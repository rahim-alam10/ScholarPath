const mongoose = require('mongoose');

const userReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity' },
    reportType: {
      type: String,
      enum: ['expired', 'incorrect', 'broken_link', 'feedback'],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    status: { type: String, enum: ['open', 'reviewing', 'resolved'], default: 'open' },
  },
  { timestamps: true },
);

module.exports = mongoose.models.UserReport || mongoose.model('UserReport', userReportSchema);
