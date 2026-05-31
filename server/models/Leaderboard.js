const mongoose = require('mongoose');

const LeaderboardSchema = new mongoose.Schema({
  session_uuid: String,
  nickname: String,
  xp: Number,
  streak: Number,
  domain: String,
  misconceptions_fixed: Number,
  /** Opt-in: allow top learners to expose a graftable graph blueprint */
  share_mind: { type: Boolean, default: false },
  week_start: { type: Date, index: { expireAfterSeconds: 604800 } }
});

module.exports = mongoose.model('Leaderboard', LeaderboardSchema);
