const express = require('express');
const router = express.Router();
const Node = require('../models/Node');

// GET /api/export/brain — returns graph data for a journey
router.get('/brain', async (req, res) => {
  try {
    const { journeyId } = req.query;
    if (!journeyId) return res.status(400).json({ error: 'journeyId required' });
    const nodes = await Node.find({ journey_id: journeyId });
    res.json({ nodes, exportedAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
