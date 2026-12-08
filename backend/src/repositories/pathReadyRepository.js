const mongoose = require('mongoose');
const AcademicProfile = require('../models/academicProfile.model');
const Application = require('../models/application.model');
const ChecklistItem = require('../models/checklistItem.model');
const AdminAuditLog = require('../models/adminAuditLog.model');
const Opportunity = require('../models/opportunity.model');
const Profile = require('../models/profile.model');
const User = require('../models/user.model');
const SavedOpportunity = require('../models/savedOpportunity.model');
const Scholarship = require('../models/scholarship.model');
const ResearchOpportunity = require('../models/researchOpportunity.model');
const UserReport = require('../models/userReport.model');
const SavedSearch = require('../models/savedSearch.model');
const PasswordResetToken = require('../models/passwordResetToken.model');

const legacyModels = {
  scholarship: Scholarship,
  research: ResearchOpportunity,
};

function createPathReadyRepository() {
  return {
    listOpportunities({ category, search, filters = {} } = {}) {
      const filter = { published: true };
      if (category) filter.category = category;
      if (filters.educationLevel?.length) filter.educationLevels = { $in: filters.educationLevel };
      if (filters.field?.length) filter.fields = { $in: filters.field };
      if (filters.province?.length) filter.provinces = { $in: filters.province };
      if (filters.city?.length) filter.cities = { $in: filters.city };
      if (filters.fundingType?.length) filter.fundingType = { $in: filters.fundingType };
      if (filters.duration?.length) filter.duration = { $in: filters.duration };
      if (filters.opportunityType?.length) filter.opportunityType = { $in: filters.opportunityType };
      if (filters.deadlineBefore) filter.deadline = { $lte: filters.deadlineBefore };
      if (filters.deadlineAfter) {
        filter.deadline = { ...filter.deadline, $gte: filters.deadlineAfter };
      }
      if (search) {
        const expression = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [
          { title: expression },
          { provider: expression },
          { summary: expression },
          { researchArea: expression },
          { fields: expression },
        ];
      }
      return Opportunity.find(filter).sort({ deadline: 1, title: 1 }).lean().exec();
    },

    async findOpportunity(category, identifier) {
      if (!['scholarship', 'research', 'admission', 'internship', 'job'].includes(category)) {
        return null;
      }
      if (legacyModels[category]) {
        const Model = legacyModels[category];
        const byId = mongoose.isValidObjectId(identifier) ? { _id: identifier } : null;
        const bySlug = { slug: identifier.toLowerCase() };
        const [legacy] = await Model.find({
          ...(byId ? { $or: [byId, bySlug] } : bySlug),
        }).limit(1).lean().exec();
        if (legacy) return legacy;
      }
      const filter = { category, published: true };
      if (mongoose.isValidObjectId(identifier)) {
        filter.$or = [{ _id: identifier }];
      } else {
        filter.slug = identifier.toLowerCase();
      }
      return Opportunity.findOne(filter).lean().exec();
    },

    getProfile(userId) {
      return Profile.findOne({ user: userId }).lean().exec();
    },

    async exportAccountData(userId) {
      const [account, academicProfile, profile, saved, applications, checklists, reports, savedSearches] = await Promise.all([
        User.findById(userId).select('name email role createdAt updatedAt').lean().exec(),
        AcademicProfile.findOne({ user: userId }).lean().exec(),
        Profile.findOne({ user: userId }).lean().exec(),
        SavedOpportunity.find({ user: userId }).sort({ createdAt: -1 }).lean().exec(),
        Application.find({ user: userId }).sort({ updatedAt: -1 }).lean().exec(),
        ChecklistItem.find({ user: userId }).sort({ createdAt: 1 }).lean().exec(),
        UserReport.find({ user: userId }).sort({ createdAt: -1 }).lean().exec(),
        SavedSearch.find({ user: userId }).sort({ createdAt: -1 }).lean().exec(),
      ]);
      if (!account) return null;
      return {
        exportedAt: new Date().toISOString(),
        account,
        academicProfile,
        profile,
        savedOpportunities: saved,
        applications,
        checklists,
        reports,
        savedSearches,
      };
    },

    async deleteAccount(userId) {
      const session = await User.startSession();
      let deleted = false;
      try {
        await session.withTransaction(async () => {
          const account = await User.findById(userId).select('_id').session(session).lean().exec();
          if (!account) return;
          for (const Model of [
            AcademicProfile,
            Profile,
            SavedOpportunity,
            Application,
            ChecklistItem,
            UserReport,
            SavedSearch,
            PasswordResetToken,
          ]) {
            await Model.deleteMany({ user: userId }).session(session).exec();
          }
          const result = await User.deleteOne({ _id: userId }).session(session).exec();
          deleted = result.deletedCount > 0;
        });
        return deleted;
      } finally {
        await session.endSession();
      }
    },

    async updateAccount(userId, values) {
      try {
        return await User.findByIdAndUpdate(
          userId,
          { $set: values },
          { new: true, runValidators: true },
        ).lean().exec();
      } catch (error) {
        if (error.code === 11000) return null;
        throw error;
      }
    },

    updateProfile(userId, profile) {
      return Profile.findOneAndUpdate(
        { user: userId },
        { $set: profile, $setOnInsert: { user: userId } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      ).lean().exec();
    },

    async listSaved(userId) {
      const records = await SavedOpportunity.find({ user: userId }).sort({ createdAt: -1 }).lean().exec();
      return Promise.all(records.map(async (record) => ({
        id: record._id.toString(),
        category: record.opportunityType,
        opportunityId: record.opportunity.toString(),
        savedAt: record.createdAt,
        opportunity: await this.findOpportunity(record.opportunityType, record.opportunity.toString()),
      })));
    },

    async saveOpportunity(userId, category, opportunityId) {
      const opportunity = await this.findOpportunity(category, opportunityId);
      if (!opportunity) return null;
      const record = await SavedOpportunity.findOneAndUpdate(
        { user: userId, opportunityType: category, opportunity: opportunity._id },
        { $setOnInsert: { user: userId, opportunityType: category, opportunity: opportunity._id } },
        { new: true, upsert: true, runValidators: true },
      ).lean().exec();
      return { id: record._id.toString(), category, opportunityId: record.opportunity.toString() };
    },

    async removeSaved(userId, savedId) {
      if (!mongoose.isValidObjectId(savedId)) return false;
      const result = await SavedOpportunity.deleteOne({ _id: savedId, user: userId }).exec();
      return result.deletedCount > 0;
    },

    listSavedSearches(userId) {
      return SavedSearch.find({ user: userId }).sort({ createdAt: -1 }).lean().exec();
    },

    async createSavedSearch(userId, search) {
      if (await SavedSearch.countDocuments({ user: userId }).exec() >= 10) {
        return { limitReached: true };
      }
      try {
        const record = await SavedSearch.create({ user: userId, ...search });
        return { limitReached: false, record };
      } catch (error) {
        if (error.code === 11000) return { duplicateName: true };
        throw error;
      }
    },

    async removeSavedSearch(userId, searchId) {
      if (!mongoose.isValidObjectId(searchId)) return false;
      const result = await SavedSearch.deleteOne({ _id: searchId, user: userId }).exec();
      return result.deletedCount > 0;
    },

    listApplications(userId) {
      return Application.find({ user: userId }).sort({ updatedAt: -1 }).lean().exec();
    },

    async updateApplication(userId, { category, opportunityId, status, notes, outcomeFeedback }) {
      const opportunity = await this.findOpportunity(category, opportunityId);
      if (!opportunity) return null;
      return Application.findOneAndUpdate(
        { user: userId, opportunityType: category, opportunity: opportunity._id },
        {
          $set: { status, notes, outcomeFeedback },
          $setOnInsert: { user: userId, opportunityType: category, opportunity: opportunity._id },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      ).lean().exec();
    },

    listChecklist(userId, opportunityId) {
      return ChecklistItem.find({ user: userId, opportunity: opportunityId }).sort({ createdAt: 1 }).lean().exec();
    },

    async updateChecklistItem(userId, opportunityId, item) {
      const opportunity = await Opportunity.findOne({
        _id: opportunityId,
        published: true,
      }).select('_id requiredDocuments').lean().exec();
      if (!opportunity) return null;

      const configuredDocument = opportunity.requiredDocuments.find(
        (document) => document._id.toString() === item.documentKey,
      );
      if (!configuredDocument && !item.isCustom) return null;
      const name = configuredDocument?.name ?? item.name;
      return ChecklistItem.findOneAndUpdate(
        { user: userId, opportunity: opportunityId, documentKey: item.documentKey },
        {
          $set: {
            name,
            status: item.status,
            isCustom: Boolean(item.isCustom),
            includeInReadiness: configuredDocument
              ? configuredDocument.isMandatory
              : Boolean(item.includeInReadiness),
            vaultDocumentId: item.vaultDocumentId || undefined,
          },
          $setOnInsert: {
            user: userId,
            opportunity: opportunityId,
            documentKey: item.documentKey,
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      ).lean().exec();
    },

    listAdminOpportunities() {
      return Opportunity.find().sort({ updatedAt: -1 }).lean().exec();
    },

    createAdminOpportunity(adminId, values) {
      return Opportunity.create({ ...values, createdBy: adminId });
    },

    async updateAdminOpportunity(adminId, opportunityId, values) {
      const { published, ...content } = values;
      const changesContent = Object.keys(content).length > 0;
      if (published === true) {
        const current = await Opportunity.findById(opportunityId).select('verified').lean().exec();
        if (!current?.verified) return null;
      }
      const update = {
        ...content,
        ...(published === undefined ? {} : { published }),
        ...(changesContent ? { verified: false, lastVerifiedAt: null, published: published ?? false } : {}),
      };
      const opportunity = await Opportunity.findByIdAndUpdate(
        opportunityId,
        { $set: update },
        { new: true, runValidators: true },
      ).lean().exec();
      if (opportunity) await this.writeAudit(adminId, 'update', 'Opportunity', opportunityId);
      return opportunity;
    },

    async verifyAdminOpportunity(adminId, opportunityId) {
      const opportunity = await Opportunity.findByIdAndUpdate(
        { _id: opportunityId, sourceUrl: { $type: 'string', $ne: '' } },
        { $set: { verified: true, lastVerifiedAt: new Date() } },
        { new: true, runValidators: true },
      ).lean().exec();
      if (opportunity) await this.writeAudit(adminId, 'verify', 'Opportunity', opportunityId);
      return opportunity;
    },

    async deleteAdminOpportunity(adminId, opportunityId) {
      const opportunity = await Opportunity.findByIdAndDelete(opportunityId).lean().exec();
      if (opportunity) await this.writeAudit(adminId, 'delete', 'Opportunity', opportunityId);
      return Boolean(opportunity);
    },

    async writeAudit(adminId, action, entityType, entityId) {
      return AdminAuditLog.create({ admin: adminId, action, entityType, entityId: String(entityId) });
    },

    createReport(userId, report) {
      return UserReport.create({ user: userId, ...report });
    },

    listReports() {
      return UserReport.find().sort({ createdAt: -1 }).lean().exec();
    },

    updateReportStatus(adminId, reportId, status) {
      return UserReport.findByIdAndUpdate(reportId, { $set: { status } }, { new: true, runValidators: true })
        .lean()
        .exec()
        .then(async (report) => {
          if (report) await this.writeAudit(adminId, 'update-report', 'UserReport', reportId);
          return report;
        });
    },
  };
}

module.exports = { createPathReadyRepository };
