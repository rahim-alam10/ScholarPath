const mongoose = require('mongoose');

const savedSearchSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    category: {
      type: String,
      enum: ['all', 'scholarship', 'research', 'admission', 'internship', 'job'],
      default: 'all',
      required: true,
    },
    search: { type: String, trim: true, maxlength: 150, default: '' },
    filters: {
      educationLevel: [{ type: String, trim: true, maxlength: 100 }],
      field: [{ type: String, trim: true, maxlength: 150 }],
      province: [{ type: String, trim: true, maxlength: 100 }],
      city: [{ type: String, trim: true, maxlength: 100 }],
      fundingType: [{ type: String, trim: true, maxlength: 100 }],
      duration: [{ type: String, trim: true, maxlength: 100 }],
      opportunityType: [{ type: String, trim: true, maxlength: 100 }],
    },
  },
  { timestamps: true },
);

savedSearchSchema.index({ user: 1, name: 1 }, { unique: true });

module.exports = mongoose.models.SavedSearch || mongoose.model('SavedSearch', savedSearchSchema);
