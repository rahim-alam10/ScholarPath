const mongoose = require('mongoose');

const eligibilityCriterionSchema = new mongoose.Schema(
  {
    field: { type: String, required: true, trim: true, maxlength: 100 },
    operator: {
      type: String,
      enum: ['equals', 'in', 'gte', 'lte', 'contains'],
      default: 'equals',
    },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    type: { type: String, enum: ['mandatory', 'preferred'], default: 'mandatory' },
  },
  { _id: true },
);

const requiredDocumentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000 },
    isMandatory: { type: Boolean, default: true },
  },
  { _id: true },
);

const opportunitySchema = new mongoose.Schema(
  {
    slug: { type: String, unique: true, sparse: true, lowercase: true, trim: true, maxlength: 220 },
    category: {
      type: String,
      enum: ['scholarship', 'research', 'admission', 'internship', 'job'],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    provider: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, trim: true, maxlength: 10000 },
    location: { type: String, trim: true, maxlength: 200 },
    country: { type: String, trim: true, maxlength: 100 },
    eligibleCountries: [{ type: String, trim: true, maxlength: 100 }],
    openingDate: { type: Date },
    deadline: { type: Date },
    applicationInstructions: { type: String, trim: true, maxlength: 10000 },
    officialUrl: { type: String, trim: true, maxlength: 2048 },
    sourceOrganization: { type: String, trim: true, maxlength: 200 },
    sourceUrl: { type: String, trim: true, maxlength: 2048 },
    verified: { type: Boolean, default: false },
    lastVerifiedAt: { type: Date },
    educationLevels: [{ type: String, trim: true, maxlength: 100 }],
    fields: [{ type: String, trim: true, maxlength: 150 }],
    provinces: [{ type: String, trim: true, maxlength: 100 }],
    cities: [{ type: String, trim: true, maxlength: 100 }],
    fundingType: { type: String, trim: true, maxlength: 100 },
    benefits: [{ type: String, trim: true, maxlength: 500 }],
    eligibleClasses: [{ type: String, trim: true, maxlength: 100 }],
    supervisor: { type: String, trim: true, maxlength: 200 },
    researchArea: { type: String, trim: true, maxlength: 200 },
    duration: { type: String, trim: true, maxlength: 100 },
    stipend: { type: String, trim: true, maxlength: 100 },
    opportunityType: { type: String, trim: true, maxlength: 100 },
    program: { type: String, trim: true, maxlength: 200 },
    intake: { type: String, trim: true, maxlength: 100 },
    meritCriteria: [{ type: String, trim: true, maxlength: 500 }],
    role: { type: String, trim: true, maxlength: 200 },
    skills: [{ type: String, trim: true, maxlength: 150 }],
    salary: { type: String, trim: true, maxlength: 100 },
    eligibilityCriteria: [eligibilityCriterionSchema],
    requiredDocuments: [requiredDocumentSchema],
    published: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

opportunitySchema.index({
  title: 'text',
  provider: 'text',
  summary: 'text',
  researchArea: 'text',
  fields: 'text',
});

module.exports = mongoose.models.Opportunity
  || mongoose.model('Opportunity', opportunitySchema);
