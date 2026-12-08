const { HttpError } = require('../errors/httpError');
const { readJsonBody } = require('../http/json');
const { toPublicProfile } = require('../services/authService');

const categories = new Set(['scholarship', 'research', 'admission', 'internship', 'job']);
const savedSearchCategories = new Set(['all', ...categories]);
const savedSearchFilterFields = new Set([
  'educationLevel',
  'field',
  'province',
  'city',
  'fundingType',
  'duration',
  'opportunityType',
]);
const reportTypes = new Set(['expired', 'incorrect', 'broken_link', 'feedback']);
const trackerStatuses = new Set([
  'Interested',
  'Preparing Documents',
  'Applied',
  'Under Review',
  'Accepted',
  'Rejected',
]);
const profileFields = new Set([
  'phone',
  'dateOfBirth',
  'address',
  'province',
  'city',
  'educationLevel',
  'classOrDegree',
  'institution',
  'department',
  'semester',
  'studentId',
  'marksOrCGPA',
  'graduationYear',
  'skills',
  'experience',
  'interests',
  'languages',
  'portfolioUrl',
  'linkedInUrl',
  'preferences',
]);
const criterionOperators = new Set(['equals', 'in', 'gte', 'lte', 'contains']);

function validateRequirements(eligibilityCriteria, requiredDocuments) {
  if (eligibilityCriteria !== undefined && (
    !Array.isArray(eligibilityCriteria)
    || eligibilityCriteria.some((criterion) =>
      !criterion
      || typeof criterion !== 'object'
      || typeof criterion.field !== 'string'
      || !criterion.field.trim()
      || !criterionOperators.has(criterion.operator)
      || !['mandatory', 'preferred'].includes(criterion.type)
      || criterion.value === undefined)
  )) {
    throw new HttpError(400, 'Eligibility criteria must contain valid fields, operators, values, and types.');
  }
  if (requiredDocuments !== undefined && (
    !Array.isArray(requiredDocuments)
    || requiredDocuments.some((document) =>
      !document
      || typeof document !== 'object'
      || typeof document.name !== 'string'
      || !document.name.trim()
      || (document.isMandatory !== undefined && typeof document.isMandatory !== 'boolean'))
  )) {
    throw new HttpError(400, 'Required documents must have a name and a valid mandatory flag.');
  }
}

function getUserId(request, authService) {
  const match = (request.headers.authorization ?? '').match(/^Bearer\s+([^\s]+)$/i);
  return match ? authService.getUserForToken(match[1]) : null;
}

function validHttpUrl(value) {
  if (!value) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function serializeOpportunity(opportunity) {
  const { _id, __v, ...fields } = opportunity;
  const now = new Date();
  const openingDate = fields.openingDate ? new Date(fields.openingDate) : null;
  const deadline = fields.deadline ? new Date(fields.deadline) : null;
  const status = !deadline
    ? 'Not specified'
    : deadline < now
      ? 'Closed'
      : openingDate && openingDate > now
        ? 'Upcoming'
        : deadline.getTime() - now.getTime() <= 7 * 24 * 60 * 60 * 1000
          ? 'Closing Soon'
          : 'Open';
  return { ...fields, id: _id.toString(), status };
}

function createPathReadyController(authService, repository) {
  async function requireUser(request) {
    const user = await getUserId(request, authService);
    if (!user) throw new HttpError(401, 'A valid bearer token is required.');
    return user._id?.toString() ?? user.id;
  }

  async function requireAdmin(request) {
    const user = await getUserId(request, authService);
    if (!user) throw new HttpError(401, 'A valid bearer token is required.');
    if (user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.');
    return user._id?.toString() ?? user.id;
  }

  return {
    async listOpportunities(request) {
      const url = new URL(request.url, 'http://localhost');
      const category = url.searchParams.get('category')?.trim().toLowerCase();
      const search = url.searchParams.get('search')?.trim();
      if (category && !categories.has(category)) {
        throw new HttpError(400, 'A supported opportunity category is required.');
      }
      const filters = {
        educationLevel: url.searchParams.getAll('educationLevel'),
        field: url.searchParams.getAll('field'),
        province: url.searchParams.getAll('province'),
        city: url.searchParams.getAll('city'),
        fundingType: url.searchParams.getAll('fundingType'),
        duration: url.searchParams.getAll('duration'),
        opportunityType: url.searchParams.getAll('opportunityType'),
      };
      const dateFilter = (key) => {
        const value = url.searchParams.get(key);
        if (!value) return undefined;
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
          throw new HttpError(400, `${key} must be a valid date.`);
        }
        return date;
      };
      const opportunities = await repository.listOpportunities({
        category,
        search,
        filters: {
          ...Object.fromEntries(
            Object.entries(filters).filter(([, values]) => values.length > 0),
          ),
          deadlineBefore: dateFilter('deadlineBefore'),
          deadlineAfter: dateFilter('deadlineAfter'),
        },
      });
      return { statusCode: 200, body: opportunities.map(serializeOpportunity) };
    },

    async getOpportunity(_request, category, opportunityId) {
      if (!categories.has(category) || !opportunityId) {
        throw new HttpError(400, 'A valid opportunity category and ID are required.');
      }
      const opportunity = await repository.findOpportunity(category, opportunityId);
      if (!opportunity) throw new HttpError(404, 'Opportunity not found.');
      return { statusCode: 200, body: serializeOpportunity(opportunity) };
    },

    async getProfile(request) {
      const userId = await requireUser(request);
      const profile = await repository.getProfile(userId);
      return { statusCode: 200, body: profile ?? {} };
    },

    async updateProfile(request) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'Profile must be a JSON object.');
      }
      const profile = {};
      for (const [field, value] of Object.entries(body)) {
        if (!profileFields.has(field)) {
          throw new HttpError(400, `Unsupported profile field: ${field}.`);
        }
        if (['skills', 'interests', 'languages'].includes(field)) {
          if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
            throw new HttpError(400, `${field} must be a list of strings.`);
          }
          profile[field] = value.map((entry) => entry.trim()).filter(Boolean).slice(0, 30);
        } else if (field === 'preferences') {
          if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new HttpError(400, 'Preferences must be a JSON object.');
          }
          const preferences = {};
          for (const [preference, preferenceValue] of Object.entries(value)) {
            if (preference === 'language') {
              if (!['English', 'اردو'].includes(preferenceValue)) {
                throw new HttpError(400, 'Language must be English or Urdu.');
              }
              preferences.language = preferenceValue;
            } else if (preference === 'reminders') {
              if (
                !Array.isArray(preferenceValue)
                || preferenceValue.length !== 3
                || preferenceValue.some((enabled) => typeof enabled !== 'boolean')
              ) {
                throw new HttpError(400, 'Reminder preferences must contain three boolean values.');
              }
              preferences.reminders = preferenceValue;
            } else {
              throw new HttpError(400, `Unsupported preference: ${preference}.`);
            }
          }
          profile[field] = preferences;
        } else if (field === 'graduationYear') {
          if (value !== '' && value !== null && (!Number.isInteger(value) || value < 1900 || value > 2200)) {
            throw new HttpError(400, 'Graduation year must be a valid year.');
          }
          profile[field] = value === '' || value === null ? undefined : value;
        } else if (field === 'dateOfBirth') {
          if (value !== '' && value !== null && (
            typeof value !== 'string' || Number.isNaN(Date.parse(value))
          )) {
            throw new HttpError(400, 'Date of birth must be a valid date.');
          }
          profile[field] = value === '' || value === null ? undefined : value;
        } else if (typeof value !== 'string') {
          throw new HttpError(400, `${field} must be a string.`);
        } else {
          profile[field] = value.trim();
        }
      }
      const saved = await repository.updateProfile(userId, profile);
      return { statusCode: 200, body: saved };
    },

    async updateAccount(request) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!name || name.length > 100) {
        throw new HttpError(400, 'Name must be between 1 and 100 characters.');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        throw new HttpError(400, 'A valid email address is required.');
      }
      const user = await repository.updateAccount(userId, { name, email });
      if (!user) throw new HttpError(409, 'An account with this email already exists.');
      const academicProfile = await authService.getAcademicProfile(user);
      return { statusCode: 200, body: toPublicProfile(user, academicProfile) };
    },

    async exportAccountData(request) {
      const userId = await requireUser(request);
      const data = await repository.exportAccountData(userId);
      if (!data) throw new HttpError(404, 'Account data not found.');
      return { statusCode: 200, body: data };
    },

    async deleteAccount(request) {
      const userId = await requireUser(request);
      const deleted = await repository.deleteAccount(userId);
      if (!deleted) throw new HttpError(404, 'Account not found.');
      authService.invalidateUserSessions(userId);
      return { statusCode: 200, body: { deleted: true } };
    },

    async listSaved(request) {
      const userId = await requireUser(request);
      return { statusCode: 200, body: await repository.listSaved(userId) };
    },

    async saveOpportunity(request) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      if (!categories.has(body?.category) || typeof body?.opportunityId !== 'string') {
        throw new HttpError(400, 'A valid category and opportunity ID are required.');
      }
      const saved = await repository.saveOpportunity(userId, body.category, body.opportunityId);
      if (!saved) throw new HttpError(404, 'Opportunity not found.');
      return { statusCode: 201, body: saved };
    },

    async removeSaved(request, savedId) {
      const userId = await requireUser(request);
      const removed = await repository.removeSaved(userId, savedId);
      if (!removed) throw new HttpError(404, 'Saved opportunity not found.');
      return { statusCode: 200, body: { removed: true } };
    },

    async listSavedSearches(request) {
      const userId = await requireUser(request);
      return { statusCode: 200, body: await repository.listSavedSearches(userId) };
    },

    async createSavedSearch(request) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const category = body?.category ?? 'all';
      const search = typeof body?.search === 'string' ? body.search.trim() : '';
      const filters = body?.filters ?? {};
      if (!name || name.length > 60 || !savedSearchCategories.has(category) || search.length > 150) {
        throw new HttpError(400, 'Provide a name, valid category, and search text for the saved search.');
      }
      if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
        throw new HttpError(400, 'Saved search filters must be an object.');
      }
      const normalizedFilters = {};
      for (const [field, values] of Object.entries(filters)) {
        if (!savedSearchFilterFields.has(field)) {
          throw new HttpError(400, `Unsupported saved-search filter: ${field}.`);
        }
        if (
          !Array.isArray(values)
          || values.length > 10
          || values.some((value) => typeof value !== 'string' || value.trim().length > 150)
        ) {
          throw new HttpError(400, `${field} must be a list of up to 10 short text values.`);
        }
        normalizedFilters[field] = values.map((value) => value.trim()).filter(Boolean);
      }
      const result = await repository.createSavedSearch(userId, {
        name,
        category,
        search,
        filters: normalizedFilters,
      });
      if (result.limitReached) throw new HttpError(409, 'You can save up to 10 searches.');
      if (result.duplicateName) throw new HttpError(409, 'A saved search with this name already exists.');
      return { statusCode: 201, body: result.record };
    },

    async removeSavedSearch(request, searchId) {
      const userId = await requireUser(request);
      const removed = await repository.removeSavedSearch(userId, searchId);
      if (!removed) throw new HttpError(404, 'Saved search not found.');
      return { statusCode: 200, body: { removed: true } };
    },

    async listApplications(request) {
      const userId = await requireUser(request);
      return { statusCode: 200, body: await repository.listApplications(userId) };
    },

    async updateApplication(request) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      if (
        !categories.has(body?.category)
        || typeof body?.opportunityId !== 'string'
        || !trackerStatuses.has(body?.status)
        || (body.notes !== undefined && typeof body.notes !== 'string')
        || (body.outcomeFeedback !== undefined
          && (typeof body.outcomeFeedback !== 'string' || body.outcomeFeedback.length > 2000))
      ) {
        throw new HttpError(400, 'A valid opportunity, tracker status, and optional notes or outcome feedback are required.');
      }
      const application = await repository.updateApplication(userId, {
        ...body,
        notes: body.notes?.trim() ?? '',
        outcomeFeedback: body.outcomeFeedback?.trim() ?? '',
      });
      if (!application) throw new HttpError(404, 'Opportunity not found.');
      return { statusCode: 200, body: application };
    },

    async listChecklist(request, opportunityId) {
      const userId = await requireUser(request);
      return {
        statusCode: 200,
        body: await repository.listChecklist(userId, opportunityId),
      };
    },

    async updateChecklistItem(request, opportunityId) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      if (
        typeof body?.documentKey !== 'string'
        || typeof body?.name !== 'string'
        || !['Prepared', 'Missing'].includes(body?.status)
        || (body.isCustom !== undefined && typeof body.isCustom !== 'boolean')
        || (body.includeInReadiness !== undefined && typeof body.includeInReadiness !== 'boolean')
      ) {
        throw new HttpError(400, 'A valid checklist item is required.');
      }
      const item = await repository.updateChecklistItem(userId, opportunityId, body);
      if (!item) throw new HttpError(404, 'Opportunity or required document not found.');
      return { statusCode: 200, body: item };
    },

    async createReport(request) {
      const userId = await requireUser(request);
      const body = await readJsonBody(request);
      if (
        !reportTypes.has(body?.reportType)
        || typeof body?.description !== 'string'
        || !body.description.trim()
      ) {
        throw new HttpError(400, 'A report type and description are required.');
      }
      const report = await repository.createReport(userId, {
        reportType: body.reportType,
        description: body.description.trim(),
        ...(body.opportunityId ? { opportunity: body.opportunityId } : {}),
      });
      return { statusCode: 201, body: report };
    },

    async listAdminOpportunities(request) {
      await requireAdmin(request);
      return { statusCode: 200, body: await repository.listAdminOpportunities() };
    },

    async createAdminOpportunity(request) {
      const adminId = await requireAdmin(request);
      const body = await readJsonBody(request);
      if (
        !categories.has(body?.category)
        || typeof body?.title !== 'string'
        || !body.title.trim()
        || typeof body?.provider !== 'string'
        || !body.provider.trim()
        || !validHttpUrl(body.officialUrl)
        || !validHttpUrl(body.sourceUrl)
      ) {
        throw new HttpError(400, 'Provide a valid category, title, provider, and HTTP(S) source/application URL.');
      }
      validateRequirements(body.eligibilityCriteria, body.requiredDocuments);
      const opportunity = await repository.createAdminOpportunity(adminId, {
        ...body,
        title: body.title.trim(),
        provider: body.provider.trim(),
        published: false,
        verified: false,
        eligibilityCriteria: Array.isArray(body.eligibilityCriteria) ? body.eligibilityCriteria : [],
        requiredDocuments: Array.isArray(body.requiredDocuments) ? body.requiredDocuments : [],
      });
      await repository.writeAudit(adminId, 'create', 'Opportunity', opportunity._id);
      return { statusCode: 201, body: serializeOpportunity(opportunity.toObject()) };
    },

    async updateAdminOpportunity(request, opportunityId) {
      const adminId = await requireAdmin(request);
      const body = await readJsonBody(request);
      if (!/^[a-f\d]{24}$/i.test(opportunityId)) {
        throw new HttpError(400, 'A valid opportunity ID is required.');
      }
      if (body.officialUrl !== undefined && !validHttpUrl(body.officialUrl)) {
        throw new HttpError(400, 'The application URL must use HTTP or HTTPS.');
      }
      if (body.sourceUrl !== undefined && !validHttpUrl(body.sourceUrl)) {
        throw new HttpError(400, 'The source URL must use HTTP or HTTPS.');
      }
      const editableFields = [
        'category',
        'slug',
        'title',
        'provider',
        'summary',
        'location',
        'country',
        'eligibleCountries',
        'openingDate',
        'deadline',
        'applicationInstructions',
        'officialUrl',
        'sourceOrganization',
        'sourceUrl',
        'educationLevels',
        'fields',
        'provinces',
        'cities',
        'fundingType',
        'benefits',
        'eligibleClasses',
        'supervisor',
        'researchArea',
        'duration',
        'stipend',
        'opportunityType',
        'program',
        'intake',
        'meritCriteria',
        'role',
        'skills',
        'salary',
        'eligibilityCriteria',
        'requiredDocuments',
        'published',
      ];
      const updates = Object.fromEntries(
        Object.entries(body).filter(([field]) => editableFields.includes(field)),
      );
      if (updates.category && !categories.has(updates.category)) {
        throw new HttpError(400, 'A supported opportunity category is required.');
      }
      validateRequirements(updates.eligibilityCriteria, updates.requiredDocuments);
      if (updates.published === true && Object.keys(updates).some((field) => field !== 'published')) {
        throw new HttpError(400, 'Save and verify listing changes before publishing.');
      }
      const opportunity = await repository.updateAdminOpportunity(adminId, opportunityId, updates);
      if (!opportunity) throw new HttpError(404, 'Opportunity not found.');
      return { statusCode: 200, body: serializeOpportunity(opportunity) };
    },

    async verifyAdminOpportunity(request, opportunityId) {
      const adminId = await requireAdmin(request);
      if (!/^[a-f\d]{24}$/i.test(opportunityId)) {
        throw new HttpError(400, 'A valid opportunity ID is required.');
      }
      const opportunity = await repository.verifyAdminOpportunity(adminId, opportunityId);
      if (!opportunity) throw new HttpError(404, 'Opportunity not found.');
      return { statusCode: 200, body: serializeOpportunity(opportunity) };
    },

    async deleteAdminOpportunity(request, opportunityId) {
      const adminId = await requireAdmin(request);
      if (!/^[a-f\d]{24}$/i.test(opportunityId)) {
        throw new HttpError(400, 'A valid opportunity ID is required.');
      }
      const deleted = await repository.deleteAdminOpportunity(adminId, opportunityId);
      if (!deleted) throw new HttpError(404, 'Opportunity not found.');
      return { statusCode: 200, body: { deleted: true } };
    },

    async listReports(request) {
      await requireAdmin(request);
      return { statusCode: 200, body: await repository.listReports() };
    },

    async updateReportStatus(request, reportId) {
      const adminId = await requireAdmin(request);
      if (!/^[a-f\d]{24}$/i.test(reportId)) {
        throw new HttpError(400, 'A valid report ID is required.');
      }
      const body = await readJsonBody(request);
      if (!['reviewing', 'resolved'].includes(body?.status)) {
        throw new HttpError(400, 'A valid report status is required.');
      }
      const report = await repository.updateReportStatus(adminId, reportId, body.status);
      if (!report) throw new HttpError(404, 'Report not found.');
      return { statusCode: 200, body: report };
    },
  };
}

module.exports = { createPathReadyController };
