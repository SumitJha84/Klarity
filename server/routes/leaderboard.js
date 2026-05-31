const express = require('express');
const router = express.Router();
const Leaderboard = require('../models/Leaderboard');
const Session = require('../models/Session');

// GET /api/leaderboard
router.get('/', async (req, res) => {
  try {
    const { filter, domain, type } = req.query;
    let query = {};

    if (domain && domain !== 'all') query.domain = domain;

    let sortField = '-xp';
    if (type === 'misconceptions') sortField = '-misconceptions_fixed';
    if (type === 'streak') sortField = '-streak';

    const entries = await Leaderboard.find(query).sort(sortField).limit(50);

    // Stats
    const stats = {
      active_learners: await Leaderboard.countDocuments(),
      total_xp: entries.reduce((sum, e) => sum + (e.xp || 0), 0),
      total_misconceptions_fixed: entries.reduce((sum, e) => sum + (e.misconceptions_fixed || 0), 0),
      max_streak: Math.max(0, ...entries.map(e => e.streak || 0))
    };

    res.json({ entries, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/leaderboard/register — set nickname, opt-in
router.post('/register', async (req, res) => {
  try {
    const { uuid, nickname, domain, share_mind } = req.body;
    const session = await Session.findOne({ uuid });
    if (!session) return res.status(404).json({ error: 'Session not found' });

    if (nickname) {
      session.nickname = nickname;
      await session.save();
    }

    // Upsert leaderboard entry
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);

    await Leaderboard.findOneAndUpdate(
      { session_uuid: uuid, week_start: { $gte: weekStart } },
      {
        session_uuid: uuid,
        nickname: nickname || session.nickname || 'Anonymous',
        xp: session.xp,
        streak: session.streak,
        domain: domain || session.primary_domain,
        misconceptions_fixed: session.misconceptions_fixed,
        week_start: weekStart,
        ...(typeof share_mind === 'boolean' ? { share_mind } : {})
      },
      { upsert: true, new: true }
    );

    res.json({ success: true, nickname: nickname || session.nickname });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/leaderboard/share-mind — toggle Hive Mind sharing (opt-in graft source)
router.patch('/share-mind', async (req, res) => {
  try {
    const { uuid, share_mind } = req.body;
    if (!uuid || typeof share_mind !== 'boolean') {
      return res.status(400).json({ error: 'uuid and share_mind (boolean) required' });
    }

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const session = await Session.findOne({ uuid });
    if (!session) return res.status(404).json({ error: 'Session not found' });

    await Leaderboard.findOneAndUpdate(
      { session_uuid: uuid, week_start: { $gte: weekStart } },
      {
        session_uuid: uuid,
        nickname: session.nickname || 'Anonymous',
        xp: session.xp,
        streak: session.streak,
        domain: session.primary_domain,
        misconceptions_fixed: session.misconceptions_fixed,
        week_start: weekStart,
        share_mind
      },
      { upsert: true, new: true }
    );

    res.json({ success: true, share_mind });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
