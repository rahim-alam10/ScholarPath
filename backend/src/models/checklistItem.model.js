const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    opportunity: { type: String, required: true, trim: true, maxlength: 100 },
    documentKey: { type: String, required: true, trim: true, maxlength: 100 },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: ['Prepared', 'Missing'], default: 'Missing' },
    isCustom: { type: Boolean, default: false },
    includeInReadiness: { type: Boolean, default: false },
    vaultDocumentId: { type: String, trim: true, maxlength: 100 },
  },
  { timestamps: true },
);

checklistItemSchema.index(
  { user: 1, opportunity: 1, documentKey: 1 },
  { unique: true },
);

module.exports = mongoose.models.ChecklistItem
  || mongoose.model('ChecklistItem', checklistItemSchema);
