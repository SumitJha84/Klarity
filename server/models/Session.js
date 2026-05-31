const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  uuid: { type: String, required: true, unique: true },
  nickname: { type: String, default: null },
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  streak: { type: Number, default: 0 },
  last_active: { type: Date, default: Date.now },
  freeze_tokens: { type: Number, default: 1 },
  misconceptions_fixed: { type: Number, default: 0 },
  domain_scores: { type: Map, of: Number, default: {} },
  primary_domain: { type: String, default: 'Multi-domain' },
  badges: [{ id: String, earned_at: Date }],
  boss_node_id: { type: String, default: null },
  boss_expires_at: { type: Date, default: null },
  active_journey_id: { type: String, default: null },
  decay_rates: { type: Map, of: Number, default: {} }
}, { timestamps: true });

module.exports = mongoose.model('Session', SessionSchema);
