const express = require('express');
const Journey = require('../models/Journey');
const Node = require('../models/Node');
const { exportPersonaCard } = require('../services/personaCardService');

const PACK_FORMAT = 'kdg-journey-pack';
const PACK_VERSION = 1;

function nodeToPackPayload(doc) {
  const o = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  return {
    concept: o.concept,
    domain: o.domain,
    status: o.status,
    confidence: o.confidence,
    decay_rate: o.decay_rate,
    weight: o.weight,
    recurrence_count: o.recurrence_count,
    domain_cross_factor: o.domain_cross_factor,
    dependencies: o.dependencies || [],
    blocks: o.blocks || [],
    misconception_text: o.misconception_text,
    fix_explanation: o.fix_explanation,
    past_misconceptions: Array.isArray(o.past_misconceptions) ? o.past_misconceptions : [],
    is_boss: o.is_boss || false,
    focus_time_ms: o.focus_time_ms || 0,
  };
}

const router = express.Router();

/**
 * Mounted at app.use('/api/journey/export-pack', router)
 * → GET /api/journey/export-pack/:journeyId?uuid=
 * → GET ...?uuid=&persona=1 — Persona Card (same URL pattern as share pack)
 */
router.get('/:journeyId', async (req, res) => {
  try {
    const { uuid, persona } = req.query;
    if (!uuid) return res.status(400).json({ error: 'uuid query param required' });

    if (persona === '1' || persona === 'true') {
      const bundle = await exportPersonaCard({
        journeyId: req.params.journeyId,
        sessionUuid: uuid,
      });
      return res.json(bundle);
    }

    const journey = await Journey.findOne({
      journey_id: req.params.journeyId,
      session_uuid: uuid,
    });
    if (!journey) return res.status(404).json({ error: 'Journey not found' });

    const nodes = await Node.find({ journey_id: req.params.journeyId });
    const pack = {
      version: PACK_VERSION,
      format: PACK_FORMAT,
      exportedAt: new Date().toISOString(),
      journey: {
        title: journey.title,
        description: journey.description || '',
        emoji: journey.emoji || '📚',
        domain: journey.domain || 'General',
        color: journey.color || '#7c3aed',
      },
      nodes: nodes.map((n) => nodeToPackPayload(n)),
    };

    res.json(pack);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
