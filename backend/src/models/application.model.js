const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    opportunityType: {
      type: String,
      enum: ['scholarship', 'research', 'admission', 'internship', 'job'],
      required: true,
    },
    opportunity: { type: mongoose.Schema.Types.ObjectId, required: true },
    status: {
      type: String,
      enum: [
        'Interested',
        'Preparing Documents',
        'Applied',
        'Under Review',
        'Accepted',
        'Rejected',
        'saved',
        'in_progress',
        'submitted',
        'accepted',
        'rejected',
      ],
      default: 'Interested',
    },
    deadline: { type: Date },
    notes: { type: String, trim: true, maxlength: 5000 },
    outcomeFeedback: { type: String, trim: true, maxlength: 2000 },
    submittedAt: { type: Date },
  },
  { timestamps: true },
);

applicationSchema.index(
  { user: 1, opportunityType: 1, opportunity: 1 },
  { unique: true },
);

module.exports = mongoose.models.Application
  || mongoose.model('Application', applicationSchema);
