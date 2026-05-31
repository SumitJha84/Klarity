const express = require('express');
const router = express.Router();
const Journey = require('../models/Journey');
const Node = require('../models/Node');
const Session = require('../models/Session');
const { calculateIntegrity } = require('../services/graphService');
const { buildFragilityMap, recalculateDomainCrossFactor } = require('../services/weightingService');
const crypto = require('crypto');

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

function validatePack(pack) {
  if (!pack || typeof pack !== 'object') return 'Invalid pack';
  if (pack.format !== PACK_FORMAT) return `Expected format "${PACK_FORMAT}"`;
  if (pack.version !== PACK_VERSION) return `Unsupported version (expected ${PACK_VERSION})`;
  if (!pack.journey || typeof pack.journey !== 'object') return 'Missing journey metadata';
  if (!Array.isArray(pack.nodes) || pack.nodes.length === 0) return 'Pack must include a non-empty nodes array';
  const seen = new Set();
  for (const n of pack.nodes) {
    if (!n || typeof n.concept !== 'string' || !n.concept.trim()) return 'Each node needs a non-empty concept';
    const key = n.concept.trim();
    if (seen.has(key)) return `Duplicate concept: ${key}`;
    seen.add(key);
    const ok = ['gap', 'misconception', 'fixed', 'ghost'];
    if (n.status && !ok.includes(n.status)) return `Invalid status on "${n.concept}"`;
  }
  return null;
}

// POST /api/journey/import-pack — create a new journey + nodes from a shareable pack (any user with uuid)
router.post('/import-pack', async (req, res) => {
  try {
    const { uuid, pack, title: titleOverride } = req.body;
    if (!uuid) return res.status(400).json({ error: 'uuid required' });

    const err = validatePack(pack);
    if (err) return res.status(400).json({ error: err });

    let session = await Session.findOne({ uuid });
    if (!session) session = await Session.create({ uuid });

    const journeyId = crypto.randomUUID();
    const meta = pack.journey;

    const journey = await Journey.create({
      journey_id: journeyId,
      session_uuid: uuid,
      title: (titleOverride && String(titleOverride).trim()) || meta.title || 'Imported journey',
      description: meta.description || '',
      emoji: meta.emoji || '📚',
      domain: meta.domain || 'General',
      color: meta.color || '#7c3aed',
      integrity: 100,
      fragility_map: {},
    });

    for (const n of pack.nodes) {
      await Node.create({
        session_uuid: uuid,
        journey_id: journeyId,
        concept: n.concept.trim(),
        domain: n.domain || 'General',
        status: n.status && ['gap', 'misconception', 'fixed', 'ghost'].includes(n.status) ? n.status : 'gap',
        confidence: Math.max(0, Math.min(100, Number(n.confidence) || 0)),
        decay_rate: n.decay_rate != null ? n.decay_rate : 0.05,
        weight: n.weight != null ? n.weight : 0,
        recurrence_count: n.recurrence_count != null ? Math.max(1, n.recurrence_count) : 1,
        domain_cross_factor: n.domain_cross_factor != null ? n.domain_cross_factor : 1.0,
        dependencies: Array.isArray(n.dependencies) ? n.dependencies : [],
        blocks: Array.isArray(n.blocks) ? n.blocks : [],
        misconception_text: n.misconception_text || null,
        fix_explanation: n.fix_explanation || null,
        past_misconceptions: Array.isArray(n.past_misconceptions) ? n.past_misconceptions : [],
        is_boss: !!n.is_boss,
        focus_time_ms: n.focus_time_ms != null ? n.focus_time_ms : 0,
      });
    }

    let allNodes = await Node.find({ journey_id: journeyId });
    for (const n of allNodes) {
      const factor = recalculateDomainCrossFactor(n, allNodes);
      if (n.domain_cross_factor !== factor) {
        n.domain_cross_factor = factor;
        await n.save();
      }
    }

    allNodes = await Node.find({ journey_id: journeyId });
    const nonGhost = allNodes.filter((n) => n.status !== 'ghost');
    journey.node_count = nonGhost.length;
    journey.gap_count = nonGhost.filter((n) => n.status === 'gap').length;
    journey.misconception_count = nonGhost.filter((n) => n.status === 'misconception').length;
    journey.fixed_count = nonGhost.filter((n) => n.status === 'fixed').length;
    journey.integrity = await calculateIntegrity(journeyId);
    await journey.save();

    await buildFragilityMap(journeyId);

    const fresh = await Journey.findOne({ journey_id: journeyId }).select('-graph_snapshots');
    res.json({
      success: true,
      journey: fresh,
      importedNodes: allNodes.length,
    });
  } catch (e) {
    console.error('import-pack error:', e);
    res.status(500).json({ error: e.message });
  }
});

// Share pack export: see server/routes/journeyExportPack.js (mounted in index.js before this router)

// GET /api/journey/:uuid — list all journeys for a session
router.get('/:uuid', async (req, res) => {
  try {
    const journeys = await Journey.find({ session_uuid: req.params.uuid })
      .sort({ last_opened_at: -1 })
      .select('-graph_snapshots');
    res.json({ journeys });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/journey — create a new journey
router.post('/', async (req, res) => {
  try {
    const { uuid, title, emoji, domain, color, description } = req.body;
    if (!uuid || !title) return res.status(400).json({ error: 'uuid and title required' });

    const journey = await Journey.create({
      journey_id: crypto.randomUUID(),
      session_uuid: uuid,
      title,
      description: description || '',
      emoji: emoji || '📚',
      domain: domain || 'General',
      color: color || '#7c3aed',
    });

    res.json({ journey });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/journey/:journeyId — update journey metadata
router.patch('/:journeyId', async (req, res) => {
  try {
    const { title, emoji, domain, color, description } = req.body;
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (emoji !== undefined) updates.emoji = emoji;
    if (domain !== undefined) updates.domain = domain;
    if (color !== undefined) updates.color = color;
    if (description !== undefined) updates.description = description;
    updates.updated_at = new Date();

    const journey = await Journey.findOneAndUpdate(
      { journey_id: req.params.journeyId },
      updates,
      { new: true }
    ).select('-graph_snapshots');

    if (!journey) return res.status(404).json({ error: 'Journey not found' });
    res.json({ journey });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/journey/:journeyId — delete journey and all its nodes
router.delete('/:journeyId', async (req, res) => {
  try {
    await Node.deleteMany({ journey_id: req.params.journeyId });
    await Journey.findOneAndDelete({ journey_id: req.params.journeyId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/journey/:journeyId/stats — fresh stats for a journey
router.get('/:journeyId/stats', async (req, res) => {
  try {
    const jid = req.params.journeyId;
    const nodes = await Node.find({ journey_id: jid, status: { $ne: 'ghost' } });
    const total = nodes.length;
    const gaps = nodes.filter(n => n.status === 'gap').length;
    const misconceptions = nodes.filter(n => n.status === 'misconception').length;
    const fixed = nodes.filter(n => n.status === 'fixed').length;
    const integrity = total > 0
      ? Math.max(0, Math.min(100, Math.round((fixed / total) * 100 - misconceptions * 5)))
      : 100;

    // Update denormalized counts on the journey
    await Journey.findOneAndUpdate({ journey_id: jid }, {
      node_count: total,
      gap_count: gaps,
      misconception_count: misconceptions,
      fixed_count: fixed,
      integrity,
      updated_at: new Date()
    });

    res.json({ total, gaps, misconceptions, fixed, integrity });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/journey/:journeyId/open — mark last opened
router.patch('/:journeyId/open', async (req, res) => {
  try {
    const journey = await Journey.findOneAndUpdate(
      { journey_id: req.params.journeyId },
      { last_opened_at: new Date() },
      { new: true }
    ).select('-graph_snapshots');
    if (!journey) return res.status(404).json({ error: 'Journey not found' });
    res.json({ journey });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
