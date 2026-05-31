const mongoose = require('mongoose');

const NodeSchema = new mongoose.Schema({
  session_uuid: { type: String, required: true, index: true },
  journey_id: { type: String, required: true, index: true },
  concept: { type: String, required: true },
  domain: { type: String, default: 'General' },
  status: {
    type: String,
    enum: ['gap', 'misconception', 'fixed', 'ghost'],
    default: 'gap'
  },
  confidence: { type: Number, default: 0, min: 0, max: 100 },
  decay_rate: { type: Number, default: 0.05 },
  weight: { type: Number, default: 0 },
  recurrence_count: { type: Number, default: 1 },
  domain_cross_factor: { type: Number, default: 1.0 },
  dependencies: [{ type: String }],
  blocks: [{ type: String }],
  misconception_text: { type: String, default: null },
  fix_explanation: { type: String, default: null },
  past_misconceptions: [{
    text: { type: String, required: true },
    fix_text: { type: String, default: null },
    frequency: { type: Number, default: 1 },
    base_weight: { type: Number, default: 1.0 },
    first_seen_at: { type: Date, default: Date.now },
    last_resolved_at: { type: Date, default: null }
  }],
  is_boss: { type: Boolean, default: false },
  focus_time_ms: { type: Number, default: 0 },
  /** Cognitive graft (Hive Mind): batch id for removal; credit = donor display name */
  graft_batch_id: { type: String, default: null, index: true },
  graft_credit: { type: String, default: null },
  graft_source_journey_id: { type: String, default: null },
  /** hive = leaderboard graft; persona = imported Persona Card (.json) blueprint */
  graft_origin: {
    type: String,
    enum: ['hive', 'persona'],
    default: null,
  },
  created_at: { type: Date, default: Date.now },
  last_visited: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Node', NodeSchema);
