const crypto = require('crypto');
const Node = require('../models/Node');
const Journey = require('../models/Journey');
const { buildFragilityMap } = require('./weightingService');

const FORMAT = 'kdg-persona-card';
const VERSION = 1;
const MIN_NODES = 2;
const MAX_TOPOLOGY_NODES = 450;

function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

function signingPayload(bundle) {
  return {
    format: bundle.format,
    version: bundle.version,
    exportedAt: bundle.exportedAt,
    persona: bundle.persona,
    topology: bundle.topology,
    mastery_sequence: bundle.mastery_sequence,
  };
}

function signBundle(bundle) {
  const secret = process.env.PERSONA_CARD_SECRET;
  if (!secret) return null;
  const body = stableStringify(signingPayload(bundle));
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

function verifyBundleSignature(bundle) {
  const secret = process.env.PERSONA_CARD_SECRET;
  if (!secret) return { ok: true, skipped: true };
  const sig = bundle.signature;
  if (!sig || typeof sig !== 'string') {
    const err = new Error('Persona Card is signed but missing signature — export with the same server secret, or clear PERSONA_CARD_SECRET for unsigned dev cards.');
    err.status = 400;
    throw err;
  }
  const expected = signBundle({ ...bundle, signature: undefined });
  const a = Buffer.from(String(sig), 'hex');
  const b = Buffer.from(String(expected), 'hex');
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    const err = new Error('Invalid Persona Card signature');
    err.status = 400;
    throw err;
  }
  if (!crypto.timingSafeEqual(a, b)) {
    const err = new Error('Invalid Persona Card signature');
    err.status = 400;
    throw err;
  }
  return { ok: true, skipped: false };
}

/**
 * Kahn-style topological order of concept names (mastery sequence).
 * Cycles: append any remaining concepts in deterministic order.
 */
function computeMasterySequence(topology) {
  const concepts = topology.map((t) => t.concept);
  const conceptSet = new Set(concepts);
  const indegree = new Map();
  const children = new Map();
  for (const c of concepts) {
    indegree.set(c, 0);
    children.set(c, []);
  }
  for (const n of topology) {
    const deps = [...new Set(n.dependencies || [])].filter((d) => conceptSet.has(d));
    for (const d of deps) {
      children.get(d).push(n.concept);
      indegree.set(n.concept, (indegree.get(n.concept) || 0) + 1);
    }
  }
  const q = concepts.filter((c) => indegree.get(c) === 0);
  q.sort((x, y) => String(x).localeCompare(String(y)));
  const out = [];
  const seen = new Set();
  while (q.length) {
    const c = q.shift();
    if (seen.has(c)) continue;
    seen.add(c);
    out.push(c);
    const downs = [...(children.get(c) || [])].sort((x, y) => String(x).localeCompare(String(y)));
    for (const down of downs) {
      indegree.set(down, indegree.get(down) - 1);
      if (indegree.get(down) === 0) q.push(down);
    }
  }
  for (const c of [...concepts].sort((x, y) => String(x).localeCompare(String(y)))) {
    if (!seen.has(c)) out.push(c);
  }
  return out;
}

function validateTopology(topology) {
  if (!Array.isArray(topology) || topology.length < MIN_NODES) {
    return `Topology must be a non-empty array with at least ${MIN_NODES} nodes`;
  }
  if (topology.length > MAX_TOPOLOGY_NODES) {
    return `Persona Card exceeds maximum size (${MAX_TOPOLOGY_NODES} concepts)`;
  }
  const seen = new Set();
  for (const n of topology) {
    if (!n || typeof n.concept !== 'string' || !n.concept.trim()) {
      return 'Each topology node needs a non-empty concept string';
    }
    const c = n.concept.trim();
    if (seen.has(c)) return `Duplicate concept in topology: ${c}`;
    seen.add(c);
    if (n.domain != null && typeof n.domain !== 'string') return 'Invalid domain type';
    if (n.dependencies != null && !Array.isArray(n.dependencies)) return 'dependencies must be an array';
    for (const d of n.dependencies || []) {
      if (typeof d !== 'string' || !d.trim()) return 'Invalid dependency name';
    }
  }
  const set = new Set([...seen]);
  for (const n of topology) {
    const c = n.concept.trim();
    const deps = [...new Set(n.dependencies || [])].map((d) => d.trim()).filter(Boolean);
    for (const d of deps) {
      if (!set.has(d)) return `Dependency "${d}" for "${c}" is not in the topology`;
    }
  }
  return null;
}

function validatePersona(persona) {
  if (!persona || typeof persona !== 'object') return 'Missing persona metadata';
  if (typeof persona.display_name !== 'string' || !persona.display_name.trim()) {
    return 'persona.display_name is required';
  }
  return null;
}

function validateBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return 'Invalid bundle';
  if (bundle.format !== FORMAT) return `Expected format "${FORMAT}"`;
  if (bundle.version !== VERSION) return `Unsupported Persona Card version (expected ${VERSION})`;
  const pErr = validatePersona(bundle.persona);
  if (pErr) return pErr;
  const tErr = validateTopology(bundle.topology);
  if (tErr) return tErr;
  if (!Array.isArray(bundle.mastery_sequence)) return 'mastery_sequence must be an array';
  const topoConcepts = new Set(bundle.topology.map((n) => n.concept.trim()));
  const seqTrimmed = bundle.mastery_sequence.map((s) => String(s).trim());
  const seqSet = new Set(seqTrimmed);
  if (seqSet.size !== seqTrimmed.length) return 'mastery_sequence must not contain duplicates';
  if (seqSet.size !== topoConcepts.size) {
    return 'mastery_sequence must list every topology concept exactly once (recommended mastery order)';
  }
  for (const step of seqTrimmed) {
    if (!topoConcepts.has(step)) {
      return 'mastery_sequence must only reference concepts from topology';
    }
  }
  return null;
}

function buildTopologyFromNodes(rawNodes) {
  const conceptSet = new Set(rawNodes.map((n) => n.concept));
  return rawNodes.map((n) => ({
    concept: n.concept,
    domain: n.domain || 'General',
    dependencies: [...new Set((n.dependencies || []).filter((d) => conceptSet.has(d)))],
  }));
}

async function exportPersonaCard({ journeyId, sessionUuid }) {
  const rawNodes = await Node.find({
    journey_id: journeyId,
    status: { $ne: 'ghost' },
  }).lean();

  if (rawNodes.length < MIN_NODES) {
    const err = new Error('Graph is too small to export as a Persona Card');
    err.status = 400;
    throw err;
  }
  if (rawNodes.length > MAX_TOPOLOGY_NODES) {
    const err = new Error(`Graph exceeds Persona Card size limit (${MAX_TOPOLOGY_NODES})`);
    err.status = 400;
    throw err;
  }

  /**
   * Authorize on nodes (source of truth), not only Journey.session_uuid.
   * GET /api/graph/:journeyId does not filter by session, so users could see a graph
   * while Journey row was missing or session_uuid out of sync — strict Journey-only
   * checks produced confusing 404s on export.
   */
  const unauthorized = rawNodes.some((n) => n.session_uuid !== sessionUuid);
  if (unauthorized) {
    const err = new Error(
      'You can only export Persona Cards for journeys you own. Open this journey from Journey Hub (not an old bookmark) if your browser session was reset.'
    );
    err.status = 403;
    throw err;
  }

  const journey = await Journey.findOne({ journey_id: journeyId }).lean();

  const topology = buildTopologyFromNodes(rawNodes);
  const mastery_sequence = computeMasterySequence(topology);

  const bundle = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    persona: {
      display_name: (journey?.title && String(journey.title).trim()) || 'Anonymous expert',
      domain: journey?.domain || rawNodes[0]?.domain || 'General',
      emoji: journey?.emoji || '🧠',
      tagline:
        'Portable cognitive blueprint — dependency structure and mastery order only. No journal text, explanations, or private payloads.',
    },
    topology,
    mastery_sequence,
  };

  const signature = signBundle(bundle);
  if (signature) bundle.signature = signature;
  bundle.alg = signature ? 'HMAC-SHA256' : 'none';

  return bundle;
}

/**
 * Apply Persona Card as ghost blueprint nodes on the user's journey (same persistence model as Hive Mind graft).
 */
async function importPersonaCard({ grafterUuid, targetJourneyId, bundle }) {
  const textErr = validateBundle(bundle);
  if (textErr) {
    const err = new Error(textErr);
    err.status = 400;
    throw err;
  }

  verifyBundleSignature(bundle);

  const target = await Journey.findOne({
    journey_id: targetJourneyId,
    session_uuid: grafterUuid,
  });
  if (!target) {
    const err = new Error('Journey not found or access denied');
    err.status = 404;
    throw err;
  }

  const credit = bundle.persona.display_name.trim();
  const targetNodes = await Node.find({ journey_id: targetJourneyId }).lean();
  const existingConcepts = new Set(targetNodes.map((n) => n.concept));

  const batchId = crypto.randomUUID();
  const docs = [];

  for (const row of bundle.topology) {
    const concept = row.concept.trim();
    if (existingConcepts.has(concept)) continue;
    existingConcepts.add(concept);

    docs.push({
      session_uuid: grafterUuid,
      journey_id: targetJourneyId,
      concept,
      domain: (row.domain && String(row.domain).trim()) || 'General',
      status: 'ghost',
      confidence: 0,
      dependencies: [...new Set((row.dependencies || []).map((d) => d.trim()).filter(Boolean))],
      blocks: [],
      misconception_text: null,
      fix_explanation: null,
      past_misconceptions: [],
      graft_batch_id: batchId,
      graft_credit: credit,
      graft_source_journey_id: null,
      graft_origin: 'persona',
    });
  }

  if (docs.length === 0) {
    return {
      grafted: 0,
      batch_id: batchId,
      credit,
      mastery_sequence: bundle.mastery_sequence,
      message: 'Every concept in this Persona Card already exists in your journey — nothing to overlay.',
    };
  }

  await Node.insertMany(docs);
  await buildFragilityMap(targetJourneyId);

  const nonGhost = await Node.find({
    journey_id: targetJourneyId,
    status: { $ne: 'ghost' },
  });
  target.node_count = nonGhost.length;
  target.gap_count = nonGhost.filter((n) => n.status === 'gap').length;
  target.misconception_count = nonGhost.filter((n) => n.status === 'misconception').length;
  target.fixed_count = nonGhost.filter((n) => n.status === 'fixed').length;
  await target.save();

  return {
    grafted: docs.length,
    batch_id: batchId,
    credit,
    mastery_sequence: bundle.mastery_sequence,
  };
}

module.exports = {
  FORMAT,
  VERSION,
  exportPersonaCard,
  importPersonaCard,
  validateBundle,
  computeMasterySequence,
};
