const express = require('express');
const router = express.Router();
const Node = require('../models/Node');
const { calculateIntegrity } = require('../services/graphService');
const { generateConceptRadioScript } = require('../services/claudeService');

// GET /api/radio/:journeyId — generate concept radio script for a journey
router.get('/:journeyId', async (req, res) => {
  try {
    const journeyId = req.params.journeyId;
    if (!journeyId) return res.status(400).json({ error: 'journeyId required' });

    // Fetch all nodes for this journey
    const nodes = await Node.find({ journey_id: journeyId });

    if (nodes.length === 0) {
      return res.json({
        title: 'Nothing to brief yet',
        duration_estimate: '0 sec',
        sentences: ['Add some content first so I have something to brief you on.'],
        empty: true,
      });
    }

    // Calculate health score
    const healthScore = await calculateIntegrity(journeyId);

    // Generate a simple today's mission from broken nodes
    const brokenNodes = nodes
      .filter(n => n.status === 'gap' || n.status === 'misconception')
      .sort((a, b) => (a.confidence || 0) - (b.confidence || 0));

    let todaysMission = null;
    if (brokenNodes.length > 0) {
      const target = brokenNodes[0];
      todaysMission = target.status === 'misconception'
        ? `Fix your misconception about "${target.concept}" — review it and mark it as understood`
        : `Study "${target.concept}" and close this knowledge gap`;
    }

    // Generate the script
    const script = await generateConceptRadioScript({
      nodes: nodes.map(n => ({
        concept: n.concept,
        domain: n.domain,
        status: n.status,
        confidence: n.confidence,
        is_misconception: n.status === 'misconception',
        misconception_text: n.misconception_text,
        fix_explanation: n.fix_explanation,
        blocks: n.blocks || [],
      })),
      healthScore,
      todaysMission,
    });

    res.json(script);
  } catch (err) {
    console.error('Radio script error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
