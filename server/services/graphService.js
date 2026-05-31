const mongoose = require('mongoose');
const Node = require('../models/Node');

/**
 * True dependency blocks the node unless it is already fixed. The focal node
 * is saved as `fixed` before this runs, so we still count it as one blocking
 * edge until we process it in the Kahn walk — otherwise we would decrement
 * along its edges twice (missing from the count but decremented anyway).
 */
function dependencyIsBlocking(depNode, fixedNodeId) {
  if (!depNode) return false;
  const depId = depNode._id.toString();
  if (depId === fixedNodeId) return true;
  return depNode.status !== 'fixed';
}

/**
 * Kahn's Topological Cascade
 *
 * When a conflict node is resolved, a Kahn-style walk propagates the "fixed"
 * state downstream in O(V+E). In-degree counts blocking dependencies; each
 * resolved node releases its outgoing edges until a child's count hits zero,
 * then that child is cascade-resolved in one atomic sweep.
 *
 * Returns cascade data with depth levels for the frontend ripple animation.
 *
 * @param {string} fixedNodeId  — MongoDB _id of the node just fixed
 * @param {string} journeyId   — journey scope
 * @returns {{ cascaded, levels, totalResolved, maxDepth }}
 */
async function calculateFixCascade(fixedNodeId, journeyId) {
  const allNodes = await Node.find({ journey_id: journeyId });

  const nodeById = new Map();
  const nodeByConcept = new Map();
  for (const n of allNodes) {
    nodeById.set(n._id.toString(), n);
    nodeByConcept.set(n.concept, n);
  }

  const fixedNode = nodeById.get(fixedNodeId);
  if (!fixedNode) return { cascaded: [], levels: {}, totalResolved: 0, maxDepth: 0 };

  // Adjacency: concept → unique downstream node ids (this node is their dependency)
  const downstream = new Map();
  for (const n of allNodes) {
    const nid = n._id.toString();
    for (const dep of n.dependencies || []) {
      if (!downstream.has(dep)) downstream.set(dep, new Set());
      downstream.get(dep).add(nid);
    }
  }

  // In-degree for each non-fixed node (except the trigger): count blocking deps
  const inDegree = new Map();
  for (const n of allNodes) {
    if (n.status === 'fixed' || n.status === 'ghost') continue;
    const id = n._id.toString();
    if (id === fixedNodeId) continue;
    let deg = 0;
    const deps = [...new Set(n.dependencies || [])];
    for (const dep of deps) {
      const depNode = nodeByConcept.get(dep);
      if (dependencyIsBlocking(depNode, fixedNodeId)) deg++;
    }
    inDegree.set(id, deg);
  }

  const queue = [{ id: fixedNodeId, depth: -1 }];
  const resolvedCascade = new Set();
  const cascaded = [];
  const levels = {};
  let maxDepth = 0;

  while (queue.length > 0) {
    const { id: currentId, depth: currentDepth } = queue.shift();
    const current = nodeById.get(currentId);
    if (!current) continue;

    const childSet = downstream.get(current.concept);
    const children = childSet ? [...childSet] : [];

    for (const childId of children) {
      const childNodePeek = nodeById.get(childId);
      if (childNodePeek?.status === 'ghost') continue;

      const childDeg = inDegree.get(childId);
      if (childDeg === undefined) continue;

      const newDeg = childDeg - 1;
      inDegree.set(childId, newDeg);

      if (newDeg > 0) continue;

      const childNode = nodeById.get(childId);
      if (!childNode || childNode.status === 'fixed') continue;
      if (resolvedCascade.has(childId)) continue;

      const childDepth = currentDepth + 1;
      maxDepth = Math.max(maxDepth, childDepth);

      cascaded.push({
        id: childId,
        concept: childNode.concept,
        oldStatus: childNode.status,
        oldConfidence: childNode.confidence,
        newStatus: 'fixed',
        newConfidence: 100,
        depth: childDepth
      });

      if (!levels[childDepth]) levels[childDepth] = [];
      levels[childDepth].push(childId);

      resolvedCascade.add(childId);
      queue.push({ id: childId, depth: childDepth });
    }
  }

  if (cascaded.length > 0) {
    const bulkOps = cascaded.map(c => ({
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(c.id) },
        update: {
          $set: {
            status: 'fixed',
            confidence: 100,
            last_visited: new Date()
          }
        }
      }
    }));
    await Node.bulkWrite(bulkOps, { ordered: false });
  }

  return { cascaded, levels, totalResolved: cascaded.length, maxDepth };
}

/**
 * computeTopologicalOrder(journeyId)
 *
 * Returns a topological ordering of node ids for the journey dependency graph
 * (Kahn's algorithm). Used by the weighting engine and frontend cascade preview.
 *
 * If the graph contains cycles, the returned array lists all nodes with no
 * incoming edges first, then nodes freed by that layer, and omits any nodes
 * still locked in a cycle (in-degree never reaches 0).
 *
 * @param {string} journeyId
 * @returns {Promise<string[]>}
 */
async function computeTopologicalOrder(journeyId) {
  const allNodes = await Node.find({ journey_id: journeyId });

  const nodeByConcept = new Map();
  for (const n of allNodes) nodeByConcept.set(n.concept, n);

  const adj = new Map();
  const inDeg = new Map();

  for (const n of allNodes) {
    const id = n._id.toString();
    adj.set(id, new Set());
    inDeg.set(id, 0);
  }

  for (const n of allNodes) {
    const childId = n._id.toString();
    const deps = [...new Set(n.dependencies || [])];
    for (const dep of deps) {
      const parent = nodeByConcept.get(dep);
      if (!parent) continue;
      const parentId = parent._id.toString();
      if (parentId === childId) continue;
      if (!adj.get(parentId).has(childId)) {
        adj.get(parentId).add(childId);
        inDeg.set(childId, inDeg.get(childId) + 1);
      }
    }
  }

  const queue = [];
  for (const [id, deg] of inDeg) {
    if (deg === 0) queue.push(id);
  }

  const order = [];
  while (queue.length > 0) {
    const id = queue.shift();
    order.push(id);
    for (const child of adj.get(id) || []) {
      const newDeg = inDeg.get(child) - 1;
      inDeg.set(child, newDeg);
      if (newDeg === 0) queue.push(child);
    }
  }

  return order;
}

/**
 * Calculate system integrity for a journey
 */
async function calculateIntegrity(journeyId) {
  const nodes = await Node.find({ journey_id: journeyId, status: { $ne: 'ghost' } });
  if (nodes.length === 0) return 100;

  const fixed = nodes.filter(n => n.status === 'fixed').length;
  const misconceptions = nodes.filter(n => n.status === 'misconception').length;
  const total = nodes.length;

  const score = Math.max(0, Math.min(100, Math.round((fixed / total) * 100 - misconceptions * 5)));
  return score;
}

module.exports = { calculateFixCascade, computeTopologicalOrder, calculateIntegrity };
