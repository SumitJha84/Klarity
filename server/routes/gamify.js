const express = require('express');
const router = express.Router();
const Session = require('../models/Session');
const Node = require('../models/Node');
const { getLevel, LEVELS, XP_TABLE } = require('../services/claudeService');

// GET /api/gamify/streak — returns streak, freeze_tokens, last_active, level, xp
router.get('/streak', async (req, res) => {
  try {
    const { uuid } = req.query;
    if (!uuid) return res.status(400).json({ error: 'uuid required' });

    let session = await Session.findOne({ uuid });
    if (!session) {
      session = await Session.create({ uuid });
    }

    // Check streak
    const now = new Date();
    const lastActive = new Date(session.last_active);
    const daysDiff = Math.floor((now - lastActive) / (1000 * 60 * 60 * 24));

    if (daysDiff === 1) {
      // Consecutive day
      session.streak += 1;
      session.last_active = now;

      // 7-day streak bonus
      if (session.streak % 7 === 0) {
        session.xp += XP_TABLE.seven_day_streak_bonus;
      }
    } else if (daysDiff > 1) {
      // Streak broken — check freeze token
      if (session.freeze_tokens > 0 && daysDiff === 2) {
        session.freeze_tokens -= 1;
        session.streak += 1;
      } else {
        session.streak = 1;
      }
      session.last_active = now;
    }
    // If daysDiff === 0, same day, no change

    const level = getLevel(session.xp);
    session.level = level.level;
    await session.save();

    res.json({
      streak: session.streak,
      freeze_tokens: session.freeze_tokens,
      last_active: session.last_active,
      level: level.level,
      level_title: level.title,
      xp: session.xp,
      next_level: LEVELS[level.level] || null,
      badges: session.badges,
      misconceptions_fixed: session.misconceptions_fixed
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gamify/xp — add XP, check level-up, update streak
router.post('/xp', async (req, res) => {
  try {
    const { uuid, action, amount } = req.body;
    let session = await Session.findOne({ uuid });
    if (!session) session = await Session.create({ uuid });

    const xpGain = amount || XP_TABLE[action] || 0;
    const oldLevel = getLevel(session.xp);
    session.xp += xpGain;
    const newLevel = getLevel(session.xp);
    session.level = newLevel.level;
    session.last_active = new Date();
    await session.save();

    res.json({
      xp: session.xp,
      xp_gained: xpGain,
      level: newLevel.level,
      level_title: newLevel.title,
      leveled_up: newLevel.level > oldLevel.level,
      next_level: LEVELS[newLevel.level] || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/gamify/boss — current weekly boss node
router.get('/boss', async (req, res) => {
  try {
    const { uuid } = req.query;
    let session = await Session.findOne({ uuid });
    if (!session) return res.json({ boss: null });

    // Check if boss expired or doesn't exist
    if (!session.boss_node_id || (session.boss_expires_at && new Date() > session.boss_expires_at)) {
      // Select new boss: node with lowest confidence and status misconception or gap
      const worstNode = await Node.findOne({
        session_uuid: uuid,
        status: { $in: ['misconception', 'gap'] }
      }).sort({ confidence: 1 });

      if (worstNode) {
        // Set expiry to next Monday midnight
        const now = new Date();
        const nextMonday = new Date(now);
        nextMonday.setDate(now.getDate() + (8 - now.getDay()) % 7);
        nextMonday.setHours(0, 0, 0, 0);

        session.boss_node_id = worstNode._id.toString();
        session.boss_expires_at = nextMonday;
        worstNode.is_boss = true;
        await worstNode.save();
        await session.save();

        return res.json({
          boss: worstNode,
          hp: 100 - worstNode.confidence,
          expires_at: nextMonday
        });
      }
      return res.json({ boss: null });
    }

    const bossNode = await Node.findById(session.boss_node_id);
    res.json({
      boss: bossNode,
      hp: bossNode ? 100 - bossNode.confidence : 0,
      expires_at: session.boss_expires_at
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
