const mongoose = require('mongoose');

const JourneySchema = new mongoose.Schema({
  journey_id: { type: String, required: true, unique: true, index: true },
  session_uuid: { type: String, required: true, index: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  emoji: { type: String, default: '📚' },
  domain: { type: String, default: 'General' },
  color: { type: String, default: '#7c3aed' },
  node_count: { type: Number, default: 0 },
  gap_count: { type: Number, default: 0 },
  misconception_count: { type: Number, default: 0 },
  fixed_count: { type: Number, default: 0 },
  integrity: { type: Number, default: 100 },
  fragility_map: { type: mongoose.Schema.Types.Mixed, default: {} },
  graph_snapshots: [{
    captured_at: { type: Date, default: Date.now },
    nodes: mongoose.Schema.Types.Mixed,
    edges: mongoose.Schema.Types.Mixed
  }],
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  last_opened_at: { type: Date, default: Date.now }
});

// Limit snapshots to 50
JourneySchema.pre('save', async function () {
  if (this.graph_snapshots && this.graph_snapshots.length > 50) {
    this.graph_snapshots = this.graph_snapshots.slice(-50);
  }
  this.updated_at = new Date();
});

module.exports = mongoose.model('Journey', JourneySchema);
