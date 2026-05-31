const express = require('express');
const router = express.Router();
const Node = require('../models/Node');
const { generateChallenge } = require('../services/claudeService');

// POST /api/challenge — AI generates MCQs for broken nodes in a journey
router.post('/', async (req, res) => {
  try {
    const { journeyId } = req.body;
    if (!journeyId) return res.status(400).json({ error: 'journeyId required' });

    const brokenNodes = await Node.find({
      journey_id: journeyId,
      status: { $in: ['misconception', 'gap'] }
    }).limit(10);

    if (brokenNodes.length === 0) {
      return res.json({ questions: [], message: 'No broken nodes to challenge!' });
    }

    const challenge = await generateChallenge(brokenNodes);

    // Map targetNodeId to actual IDs
    if (challenge.questions) {
      challenge.questions = challenge.questions.map(q => {
        const matchNode = brokenNodes.find(n => n.concept === q.targetConcept);
        return { ...q, targetNodeId: matchNode?._id.toString() || q.targetNodeId };
      });
    }

    res.json(challenge);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
