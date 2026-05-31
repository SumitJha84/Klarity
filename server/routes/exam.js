const express = require('express');
const router = express.Router();
const Node = require('../models/Node');
const Session = require('../models/Session');
const { generateExam } = require('../services/claudeService');

// POST /api/exam — generate 10-question mock paper for a journey
router.post('/', async (req, res) => {
  try {
    const { journeyId } = req.body;
    if (!journeyId) return res.status(400).json({ error: 'journeyId required' });

    const brokenNodes = await Node.find({
      journey_id: journeyId,
      status: { $in: ['misconception', 'gap'] }
    });
    const allNodes = await Node.find({ journey_id: journeyId });

    const exam = await generateExam(brokenNodes, allNodes);
    res.json(exam);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/exam/submit — evaluate answers, update nodes
router.post('/submit', async (req, res) => {
  try {
    const { uuid, journeyId, answers, questions } = req.body;
    let score = 0;
    const nodeUpdates = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const userAnswer = answers[i];
      const correct = userAnswer === q.correct;

      if (correct) score++;

      // Find and update the targeted node
      const node = await Node.findOne({
        journey_id: journeyId,
        concept: q.targetConcept
      });

      if (node) {
        const change = correct ? 15 : -10;
        node.confidence = Math.max(0, Math.min(100, node.confidence + change));
        if (correct && node.confidence >= 80) node.status = 'fixed';
        node.last_visited = new Date();
        await node.save();
        nodeUpdates.push({ concept: node.concept, newConfidence: node.confidence, correct });
      }
    }

    // Award XP
    const session = await Session.findOne({ uuid });
    if (session) {
      session.xp += score * 20;
      await session.save();
    }

    res.json({
      score,
      total: questions.length,
      percentage: Math.round((score / questions.length) * 100),
      nodeUpdates,
      xp_gained: score * 20
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
