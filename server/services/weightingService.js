const Node = require('../models/Node');
const Journey = require('../models/Journey');

/**
 * Conflict Weighting Engine
 *
 * Node weight = |downstream| × recurrence_count × domain_cross_factor
 *
 * A conflict touching ≥2 domains gets a 1.5× multiplier.
 * The AI uses the resulting fragility_map to triage which warnings to surface first.
 */

/**
 * Count unique transitive downstream concepts (nodes that depend on this one, directly or indirectly).
 * Uses a set so shared descendants (diamond DAG) are counted once.
 *
 * @param {string} concept — root concept name
 * @param {Map<string, string[]>} downstreamMap — concept → [immediate dependent concept names]
 * @returns {number}
 */
function countDownstream(concept, downstreamMap) {
  const seen = new Set();
  const stack = [...(downstreamMap.get(concept) || [])];
  while (stack.length) {
    const c = stack.pop();
    if (seen.has(c)) continue;
    seen.add(c);
    for (const child of downstreamMap.get(c) || []) {
      if (!seen.has(child)) stack.push(child);
    }
  }
  return seen.size;
}

/**
 * Recalculate the domain_cross_factor for a node.
 * 1.0 if all resolved dependency nodes share one domain; 1.5 if dependencies span ≥2 distinct domains.
 *
 * @param {object} node — the node document
 * @param {object[]} allNodes — all nodes in the journey
 * @returns {number} — 1.0 or 1.5
 */
function recalculateDomainCrossFactor(node, allNodes) {
  const deps = node.dependencies || [];
  if (deps.length === 0) return 1.0;

  const nodeByConcept = new Map();
  for (const n of allNodes) nodeByConcept.set(n.concept, n);

  const domains = new Set();
  for (const dep of deps) {
    const depNode = nodeByConcept.get(dep);
    if (depNode) domains.add(depNode.domain || 'General');
  }

  if (domains.size === 0) return 1.0;
  return domains.size >= 2 ? 1.5 : 1.0;
}

/**
 * Calculate the conflict weight for a single node.
 *
 * weight = |downstream| × recurrence_count × domain_cross_factor
 *
 * @param {object} node — the node document
 * @param {object[]} allNodes — all nodes in the journey
 * @returns {number}
 */
function calculateNodeWeight(node, allNodes, crossFactorOverride) {
  const downstreamMap = new Map();
  for (const n of allNodes) {
    for (const dep of (n.dependencies || [])) {
      if (!downstreamMap.has(dep)) downstreamMap.set(dep, []);
      downstreamMap.get(dep).push(n.concept);
    }
  }

  const downstreamCount = countDownstream(node.concept, downstreamMap);
  const recurrence = node.recurrence_count || 1;
  const crossFactor =
    crossFactorOverride !== undefined
      ? crossFactorOverride
      : node.domain_cross_factor || 1.0;

  return Math.round(downstreamCount * recurrence * crossFactor * 100) / 100;
}

/**
 * Map a numeric weight to a human-readable label.
 */
function getWeightLabel(weight) {
  if (weight >= 15) return 'critical';
  if (weight >= 8)  return 'high';
  if (weight >= 3)  return 'medium';
  return 'low';
}

/**
 * Build the journey-level fragility map.
 * Aggregates all non-fixed nodes, computes weights, sorts by weight descending,
 * assigns ranks. Saves to Journey.fragility_map.
 *
 * @param {string} journeyId
 * @returns {object} — { [nodeId]: { weight, label, rank, concept } }
 */
async function buildFragilityMap(journeyId) {
  const allNodes = await Node.find({ journey_id: journeyId });
  const brokenNodes = allNodes.filter(
    n => n.status !== 'fixed' && n.status !== 'ghost'
  );

  const weighted = [];
  for (const node of brokenNodes) {
    const crossFactor = recalculateDomainCrossFactor(node, allNodes);
    const weight = calculateNodeWeight(node, allNodes, crossFactor);

    node.weight = weight;
    node.domain_cross_factor = crossFactor;
    await node.save();

    weighted.push({
      id: node._id.toString(),
      concept: node.concept,
      weight,
      label: getWeightLabel(weight)
    });
  }

  // Sort by weight descending and assign ranks
  weighted.sort((a, b) => b.weight - a.weight);

  const fragilityMap = {};
  weighted.forEach((entry, index) => {
    fragilityMap[entry.id] = {
      weight: entry.weight,
      label: entry.label,
      rank: index + 1,
      concept: entry.concept
    };
  });

  for (const node of allNodes) {
    if ((node.status === 'fixed' || node.status === 'ghost') && node.weight !== 0) {
      node.weight = 0;
      await node.save();
    }
  }

  // Save to journey
  const journey = await Journey.findOne({ journey_id: journeyId });
  if (journey) {
    journey.fragility_map = fragilityMap;
    journey.markModified('fragility_map');
    await journey.save();
  }

  return fragilityMap;
}

module.exports = {
  calculateNodeWeight,
  buildFragilityMap,
  recalculateDomainCrossFactor
};
