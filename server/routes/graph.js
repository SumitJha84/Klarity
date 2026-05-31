const express = require('express');
const router = express.Router();
const Node = require('../models/Node');
const Session = require('../models/Session');
const Journey = require('../models/Journey');
const { explainNode } = require('../services/claudeService');
const { calculateFixCascade, calculateIntegrity } = require('../services/graphService');
const { buildFragilityMap } = require('../services/weightingService');

// GET /api/graph/:journeyId — get full graph for a journey
router.get('/:journeyId', async (req, res) => {
  try {
    const nodes = await Node.find({ journey_id: req.params.journeyId });
    const journey = await Journey.findOne({ journey_id: req.params.journeyId });
    const integrity = await calculateIntegrity(req.params.journeyId);

    // Build edges from dependencies
    const edges = [];
    for (const node of nodes) {
      for (const dep of (node.dependencies || [])) {
        const depNode = nodes.find(n => n.concept === dep);
        if (depNode) {
          edges.push({
            source: depNode._id.toString(),
            target: node._id.toString(),
            type: node.status === 'misconception' ? 'logic_rot' : 'dependency'
          });
        }
      }
    }

    res.json({
      nodes,
      edges,
      integrity,
      fragility_map: journey?.fragility_map || {},
      snapshots: journey?.graph_snapshots || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/graph/node/:id/confidence — update confidence
router.patch('/node/:id/confidence', async (req, res) => {
  try {
    const { confidence } = req.body;
    const node = await Node.findByIdAndUpdate(req.params.id, {
      confidence: Math.max(0, Math.min(100, confidence)),
      last_visited: new Date()
    }, { new: true });
    res.json(node);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/graph/node/:id/fix — fix a node, triggers cascade
router.patch('/node/:id/fix', async (req, res) => {
  try {
    const node = await Node.findById(req.params.id);
    if (!node) return res.status(404).json({ error: 'Node not found' });
    if (node.status === 'ghost') {
      return res.status(400).json({
        error: 'Ghost blueprint nodes cannot be fixed. They are a guide overlay from Cognitive Grafting.'
      });
    }

    const wasMisconception = node.status === 'misconception';

    // Archive misconception into history before fixing
    if (wasMisconception && node.misconception_text) {
      const existing = node.past_misconceptions.find(m => m.text === node.misconception_text);
      if (existing) {
        // Relapse — same misconception recurred
        existing.frequency += 1;
        existing.last_resolved_at = new Date();
      } else {
        node.past_misconceptions.push({
          text: node.misconception_text,
          fix_text: node.fix_explanation,
          frequency: 1,
          base_weight: 1.0,
          first_seen_at: node.created_at || new Date(),
          last_resolved_at: new Date()
        });
      }
    }

    node.status = 'fixed';
    node.confidence = 100;
    node.last_visited = new Date();
    await node.save();

    // Calculate cascade scoped to the journey (Kahn's topological sort)
    const cascade = await calculateFixCascade(req.params.id, node.journey_id);

    // Rebuild fragility map after cascade
    const fragilityMap = await buildFragilityMap(node.journey_id);

    // Update session XP
    const session = await Session.findOne({ uuid: node.session_uuid });
    if (session) {
      const xpGain = wasMisconception ? 50 : 25;

      // Cascade XP: 10 per resolved node, capped at 200
      const cascadeXP = Math.min(200, cascade.totalResolved * 10);
      const totalXP = xpGain + cascadeXP;

      session.xp += totalXP;
      if (wasMisconception) session.misconceptions_fixed += 1;

      // Check boss kill
      if (session.boss_node_id === req.params.id) {
        session.xp += 500;
        session.boss_node_id = null;
        if (!session.badges.find(b => b.id === 'boss_slayer')) {
          session.badges.push({ id: 'boss_slayer', earned_at: new Date() });
        }
      }

      await session.save();

      const integrity = await calculateIntegrity(node.journey_id);

      // Update journey denormalized counts
      const journey = await Journey.findOne({ journey_id: node.journey_id });
      if (journey) {
        const allNodes = await Node.find({ journey_id: node.journey_id, status: { $ne: 'ghost' } });
        journey.node_count = allNodes.length;
        journey.gap_count = allNodes.filter(n => n.status === 'gap').length;
        journey.misconception_count = allNodes.filter(n => n.status === 'misconception').length;
        journey.fixed_count = allNodes.filter(n => n.status === 'fixed').length;
        journey.integrity = integrity;
        journey.fragility_map = fragilityMap;
        journey.markModified('fragility_map');
        await journey.save();
      }

      res.json({
        node,
        cascade,
        fragility_map: fragilityMap,
        xp_gained: xpGain,
        cascade_xp: cascadeXP,
        total_xp: totalXP,
        integrity,
        boss_killed: session.boss_node_id === null && req.body.was_boss
      });
    } else {
      res.json({ node, cascade, fragility_map: fragilityMap });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/graph/node/:id/explain — AI explains why node is broken
router.get('/node/:id/explain', async (req, res) => {
  try {
    const node = await Node.findById(req.params.id);
    if (!node) return res.status(404).json({ error: 'Node not found' });

    const relatedNodes = await Node.find({
      journey_id: node.journey_id,
      _id: { $ne: node._id }
    }).limit(10);

    const explanation = await explainNode(node, relatedNodes);
    res.json(explanation);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
