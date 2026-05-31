const express = require('express');
const router = express.Router();
const {
  listGraftSources,
  performGraft,
  removeGraftBatch
} = require('../services/graftService');
const { importPersonaCard } = require('../services/personaCardService');

// GET /api/graft/sources — mentors who opted in (Hive Mind catalog)
router.get('/sources', async (req, res) => {
  try {
    const sources = await listGraftSources();
    res.json({
      sources,
      pitch:
        'Cognitive Grafting: overlay an expert dependency map as ghost blueprint nodes — Hive Mind (shared leaderboard minds) or a downloaded Persona Card (.json) from Graph → export.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/graft — Hive Mind (sourceJourneyId) OR Persona Card (bundle)
router.post('/', async (req, res) => {
  try {
    const { uuid, targetJourneyId, sourceJourneyId, bundle } = req.body || {};

    if (bundle && typeof bundle === 'object' && bundle.format === 'kdg-persona-card') {
      if (!uuid || !targetJourneyId) {
        return res.status(400).json({ error: 'uuid and targetJourneyId required for Persona Card import' });
      }
      const result = await importPersonaCard({
        grafterUuid: uuid,
        targetJourneyId,
        bundle,
      });
      return res.json(result);
    }

    if (!uuid || !targetJourneyId || !sourceJourneyId) {
      return res.status(400).json({ error: 'uuid, targetJourneyId, and sourceJourneyId required' });
    }

    const result = await performGraft({
      grafterUuid: uuid,
      targetJourneyId,
      sourceJourneyId
    });
    res.json(result);
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({ error: err.message });
  }
});

// DELETE /api/graft/:targetJourneyId/batch/:batchId?uuid=...
router.delete('/:targetJourneyId/batch/:batchId', async (req, res) => {
  try {
    const uuid = req.query.uuid || req.body?.uuid;
    if (!uuid) return res.status(400).json({ error: 'uuid query or body required' });

    const result = await removeGraftBatch({
      grafterUuid: uuid,
      targetJourneyId: req.params.targetJourneyId,
      batchId: req.params.batchId
    });
    res.json(result);
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({ error: err.message });
  }
});

module.exports = router;
