const express = require('express');
const router = express.Router();
const Node = require('../models/Node');
const Session = require('../models/Session');
const Journey = require('../models/Journey');
const JournalEntry = require('../models/JournalEntry');
const { analyzeContent } = require('../services/claudeService');
const { buildFragilityMap, recalculateDomainCrossFactor } = require('../services/weightingService');

// POST /api/upload — paste text or voice transcript, returns graph nodes
router.post('/', async (req, res) => {
  try {
    const { text, uuid, journeyId, type } = req.body;
    if (!text || !uuid || !journeyId) return res.status(400).json({ error: 'text, uuid, and journeyId required' });

    // Ensure session exists
    let session = await Session.findOne({ uuid });
    if (!session) {
      session = await Session.create({ uuid });
    }

    // Ensure journey exists
    const journey = await Journey.findOne({ journey_id: journeyId });
    if (!journey) return res.status(404).json({ error: 'Journey not found' });

    // Analyze content with AI
    const analysis = await analyzeContent(text);

    // Save nodes to DB
    const savedNodes = [];
    for (const nodeData of analysis.nodes) {
      const existing = await Node.findOne({ journey_id: journeyId, concept: nodeData.concept });
      if (existing) {
        // Relapse detection: was fixed, now misconception again
        if (existing.status === 'fixed' && nodeData.status === 'misconception' && nodeData.misconception_text) {
          // Increment recurrence count for weighting engine
          existing.recurrence_count = (existing.recurrence_count || 1) + 1;

          const prev = existing.past_misconceptions.find(m => m.text === nodeData.misconception_text);
          if (prev) {
            prev.frequency += 1;
            prev.last_resolved_at = null; // unresolved — relapsed
          } else {
            existing.past_misconceptions.push({
              text: nodeData.misconception_text,
              fix_text: null,
              frequency: 1,
              base_weight: 1.0,
              first_seen_at: new Date(),
              last_resolved_at: null
            });
          }
        }

        // Update existing node fields
        existing.status = nodeData.status;
        existing.confidence = nodeData.confidence || 0;
        existing.misconception_text = nodeData.misconception_text || existing.misconception_text;
        existing.fix_explanation = nodeData.fix_explanation || existing.fix_explanation;
        existing.dependencies = nodeData.dependencies || existing.dependencies;
        existing.blocks = nodeData.blocks || existing.blocks;
        existing.domain = nodeData.domain || existing.domain;
        existing.last_visited = new Date();
        await existing.save();
        savedNodes.push(existing);
      } else {
        const node = await Node.create({
          session_uuid: uuid,
          journey_id: journeyId,
          concept: nodeData.concept,
          domain: nodeData.domain || 'General',
          status: nodeData.status || 'gap',
          confidence: nodeData.confidence || 0,
          misconception_text: nodeData.misconception_text,
          fix_explanation: nodeData.fix_explanation,
          dependencies: nodeData.dependencies || [],
          blocks: nodeData.blocks || []
        });
        savedNodes.push(node);
      }
    }

    // Save journal entry for agentic retrieval
    const conceptNames = analysis.nodes.map(n => n.concept);
    await JournalEntry.create({
      journey_id: journeyId,
      session_uuid: uuid,
      raw_text: text,
      concepts: conceptNames,
      source_type: type || 'paste'
    });

    // Update XP for paste/voice
    const xpGain = type === 'voice' ? 15 : 10;
    session.xp += xpGain;
    session.last_active = new Date();
    await session.save();

    // Recalculate domain_cross_factor for all nodes in this journey
    const allNodesForCrossFactor = await Node.find({ journey_id: journeyId });
    for (const n of allNodesForCrossFactor) {
      const newFactor = recalculateDomainCrossFactor(n, allNodesForCrossFactor);
      if (n.domain_cross_factor !== newFactor) {
        n.domain_cross_factor = newFactor;
        await n.save();
      }
    }

    // Save graph snapshot on Journey
    const allNodes = await Node.find({ journey_id: journeyId });
    journey.graph_snapshots.push({
      captured_at: new Date(),
      nodes: allNodes.map(n => n.toObject()),
      edges: analysis.edges || []
    });

    // Update denormalized counts
    const nonGhostNodes = allNodes.filter(n => n.status !== 'ghost');
    journey.node_count = nonGhostNodes.length;
    journey.gap_count = nonGhostNodes.filter(n => n.status === 'gap').length;
    journey.misconception_count = nonGhostNodes.filter(n => n.status === 'misconception').length;
    journey.fixed_count = nonGhostNodes.filter(n => n.status === 'fixed').length;
    journey.integrity = nonGhostNodes.length > 0
      ? Math.max(0, Math.min(100, Math.round((journey.fixed_count / nonGhostNodes.length) * 100 - journey.misconception_count * 5)))
      : 100;

    // Build fragility map for AI triage
    journey.fragility_map = await buildFragilityMap(journeyId);
    journey.markModified('fragility_map');

    journey.updated_at = new Date();
    await journey.save();

    res.json({
      nodes: savedNodes,
      edges: analysis.edges || [],
      summary: analysis.summary,
      xp_gained: xpGain
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
