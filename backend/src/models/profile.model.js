const mongoose = require('mongoose');

const profileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    phone: { type: String, trim: true, maxlength: 30 },
    dateOfBirth: { type: Date },
    address: { type: String, trim: true, maxlength: 500 },
    province: { type: String, trim: true, maxlength: 100 },
    city: { type: String, trim: true, maxlength: 100 },
    educationLevel: { type: String, trim: true, maxlength: 100 },
    classOrDegree: { type: String, trim: true, maxlength: 100 },
    institution: { type: String, trim: true, maxlength: 200 },
    department: { type: String, trim: true, maxlength: 150 },
    semester: { type: String, trim: true, maxlength: 50 },
    studentId: { type: String, trim: true, maxlength: 100 },
    marksOrCGPA: { type: String, trim: true, maxlength: 50 },
    graduationYear: { type: Number, min: 1900, max: 2200 },
    skills: [{ type: String, trim: true, maxlength: 100 }],
    experience: { type: String, trim: true, maxlength: 5000 },
    interests: [{ type: String, trim: true, maxlength: 150 }],
    languages: [{ type: String, trim: true, maxlength: 100 }],
    portfolioUrl: { type: String, trim: true, maxlength: 2048 },
    linkedInUrl: { type: String, trim: true, maxlength: 2048 },
    preferences: {
      language: { type: String, enum: ['English', 'اردو'], default: 'English' },
      reminders: { type: [Boolean], default: [false, false, false] },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Profile || mongoose.model('Profile', profileSchema);
