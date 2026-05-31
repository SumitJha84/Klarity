const crypto = require('crypto');
const Node = require('../models/Node');
const Journey = require('../models/Journey');
const Leaderboard = require('../models/Leaderboard');
const { buildFragilityMap } = require('./weightingService');

const MAX_GRAFT_SOURCES = 20;
const MAX_GRAFT_RANK = 15; // only top N opt-in minds can be graft sources
const LEGEND_RANK = 5;
const MIN_NODES_TO_GRAFT = 3;

function weekStartUtc() {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Sorted opt-in leaderboard entries for the current week (by XP desc).
 */
async function getShareMindEntries() {
  const ws = weekStartUtc();
  return Leaderboard.find({
    week_start: { $gte: ws },
    share_mind: true
  })
    .sort({ xp: -1 })
    .limit(50)
    .lean();
}

/**
 * Pick the best journey to represent a learner's brain for grafting.
 */
async function pickShowcaseJourney(sessionUuid) {
  const journeys = await Journey.find({ session_uuid: sessionUuid })
    .select('journey_id title integrity domain emoji')
    .lean();

  let best = null;
  let bestCount = 0;

  for (const j of journeys) {
    const count = await Node.countDocuments({
      journey_id: j.journey_id,
      status: { $ne: 'ghost' }
    });
    if (count < MIN_NODES_TO_GRAFT) continue;
    const score = (j.integrity ?? 0) * 100 + count;
    if (!best || score > bestCount) {
      best = j;
      bestCount = score;
    }
  }
  return best;
}

/**
 * Public list: mentors whose graphs can be grafted (Hive Mind).
 */
async function listGraftSources() {
  const entries = await getShareMindEntries();
  const out = [];
  let rank = 0;

  for (const e of entries) {
    if (rank >= MAX_GRAFT_SOURCES) break;
    const journey = await pickShowcaseJourney(e.session_uuid);
    if (!journey) continue;

    out.push({
      session_uuid: e.session_uuid,
      nickname: e.nickname || 'Anonymous',
      xp: e.xp || 0,
      rank: rank + 1,
      is_legend: rank < LEGEND_RANK,
      journey_id: journey.journey_id,
      journey_title: journey.title,
      journey_emoji: journey.emoji,
      domain: journey.domain || 'General',
      integrity: journey.integrity ?? 0
    });
    rank += 1;
  }

  return out;
}

async function assertGraftSourceEligible(sourceJourneyId) {
  const sourceJourney = await Journey.findOne({ journey_id: sourceJourneyId });
  if (!sourceJourney) {
    const err = new Error('Source journey not found');
    err.status = 404;
    throw err;
  }

  const entries = await getShareMindEntries();
  const idx = entries.findIndex((e) => e.session_uuid === sourceJourney.session_uuid);
  if (idx === -1) {
    const err = new Error('This brain is not shared for Cognitive Grafting. The owner must opt in on the leaderboard.');
    err.status = 403;
    throw err;
  }
  if (idx >= MAX_GRAFT_RANK) {
    const err = new Error('Only Hive Mind mentors (top shared minds) can be grafted right now.');
    err.status = 403;
    throw err;
  }

  const donor = entries[idx];
  return {
    sourceSession: sourceJourney.session_uuid,
    credit: donor.nickname || 'Expert learner',
    rank: idx + 1,
    is_legend: idx < LEGEND_RANK
  };
}

/**
 * Copy structural blueprint from source journey as ghost nodes on target journey.
 * Skips concepts the user already has (any status). No private fields copied.
 */
async function performGraft({ grafterUuid, targetJourneyId, sourceJourneyId }) {
  const target = await Journey.findOne({
    journey_id: targetJourneyId,
    session_uuid: grafterUuid
  });
  if (!target) {
    const err = new Error('Journey not found or access denied');
    err.status = 404;
    throw err;
  }

  if (targetJourneyId === sourceJourneyId) {
    const err = new Error('Cannot graft a journey onto itself');
    err.status = 400;
    throw err;
  }

  const { credit } = await assertGraftSourceEligible(sourceJourneyId);

  const sourceNodes = await Node.find({
    journey_id: sourceJourneyId,
    status: { $ne: 'ghost' }
  }).lean();

  if (sourceNodes.length < MIN_NODES_TO_GRAFT) {
    const err = new Error('Source graph is too small to graft');
    err.status = 400;
    throw err;
  }

  const targetNodes = await Node.find({ journey_id: targetJourneyId }).lean();
  const existingConcepts = new Set(targetNodes.map((n) => n.concept));

  const batchId = crypto.randomUUID();
  const docs = [];

  for (const sn of sourceNodes) {
    if (existingConcepts.has(sn.concept)) continue;
    existingConcepts.add(sn.concept);

    docs.push({
      session_uuid: grafterUuid,
      journey_id: targetJourneyId,
      concept: sn.concept,
      domain: sn.domain || 'General',
      status: 'ghost',
      confidence: 0,
      dependencies: [...new Set(sn.dependencies || [])],
      blocks: [],
      misconception_text: null,
      fix_explanation: null,
      past_misconceptions: [],
      graft_batch_id: batchId,
      graft_credit: credit,
      graft_source_journey_id: sourceJourneyId,
      graft_origin: 'hive',
    });
  }

  if (docs.length === 0) {
    return {
      grafted: 0,
      batch_id: batchId,
      message: 'All concepts from this blueprint already exist in your journey.'
    };
  }

  await Node.insertMany(docs);
  await buildFragilityMap(targetJourneyId);

  const nonGhost = await Node.find({
    journey_id: targetJourneyId,
    status: { $ne: 'ghost' }
  });
  target.node_count = nonGhost.length;
  target.gap_count = nonGhost.filter((n) => n.status === 'gap').length;
  target.misconception_count = nonGhost.filter((n) => n.status === 'misconception').length;
  target.fixed_count = nonGhost.filter((n) => n.status === 'fixed').length;
  await target.save();

  return {
    grafted: docs.length,
    batch_id: batchId,
    credit
  };
}

async function removeGraftBatch({ grafterUuid, targetJourneyId, batchId }) {
  const target = await Journey.findOne({
    journey_id: targetJourneyId,
    session_uuid: grafterUuid
  });
  if (!target) {
    const err = new Error('Journey not found or access denied');
    err.status = 404;
    throw err;
  }

  const result = await Node.deleteMany({
    journey_id: targetJourneyId,
    graft_batch_id: batchId
  });

  await buildFragilityMap(targetJourneyId);

  const nonGhost = await Node.find({
    journey_id: targetJourneyId,
    status: { $ne: 'ghost' }
  });
  target.node_count = nonGhost.length;
  target.gap_count = nonGhost.filter((n) => n.status === 'gap').length;
  target.misconception_count = nonGhost.filter((n) => n.status === 'misconception').length;
  target.fixed_count = nonGhost.filter((n) => n.status === 'fixed').length;
  await target.save();

  return { removed: result.deletedCount };
}

module.exports = {
  listGraftSources,
  performGraft,
  removeGraftBatch,
  weekStartUtc,
  MAX_GRAFT_RANK,
  LEGEND_RANK
};
