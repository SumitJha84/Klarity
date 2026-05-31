const mongoose = require('mongoose');

const JournalEntrySchema = new mongoose.Schema({
  journey_id: { type: String, required: true, index: true },
  session_uuid: { type: String, required: true, index: true },
  raw_text: { type: String, required: true },
  concepts: [{ type: String }],   // concept names extracted by AI during upload
  source_type: { type: String, enum: ['paste', 'voice'], default: 'paste' },
  created_at: { type: Date, default: Date.now }
});

// Compound index for fast concept-based retrieval within a journey
JournalEntrySchema.index({ journey_id: 1, concepts: 1 });

module.exports = mongoose.model('JournalEntry', JournalEntrySchema);
