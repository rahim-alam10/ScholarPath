import { apiRequest } from './client';

export type OpportunityCategory =
  | 'scholarship'
  | 'research'
  | 'admission'
  | 'internship'
  | 'job';

export type TrackerStatus =
  | 'Interested'
  | 'Preparing Documents'
  | 'Applied'
  | 'Under Review'
  | 'Accepted'
  | 'Rejected';

export type EligibilityCriterion = {
  id: string;
  field: string;
  operator: 'equals' | 'in' | 'gte' | 'lte' | 'contains';
  value: string | number | string[];
  type: 'mandatory' | 'preferred';
};

export type RequiredDocument = {
  _id: string;
  name: string;
  description?: string;
  isMandatory: boolean;
};

export type PathReadyOpportunity = {
  id: string;
  category: OpportunityCategory;
  title: string;
  provider: string;
  summary?: string;
  location?: string;
  country?: string;
  eligibleCountries?: string[];
  openingDate?: string;
  deadline?: string;
  status: 'Upcoming' | 'Open' | 'Closing Soon' | 'Closed' | 'Not specified';
  applicationInstructions?: string;
  officialUrl?: string;
  sourceOrganization?: string;
  sourceUrl?: string;
  verified: boolean;
  lastVerifiedAt?: string;
  educationLevels?: string[];
  fields?: string[];
  provinces?: string[];
  cities?: string[];
  fundingType?: string;
  benefits?: string[];
  eligibleClasses?: string[];
  supervisor?: string;
  researchArea?: string;
  duration?: string;
  stipend?: string;
  opportunityType?: string;
  program?: string;
  intake?: string;
  meritCriteria?: string[];
  role?: string;
  skills?: string[];
  salary?: string;
  eligibilityCriteria: EligibilityCriterion[];
  requiredDocuments: RequiredDocument[];
};

export type SavedOpportunity = {
  id: string;
  category: OpportunityCategory;
  opportunityId: string;
  savedAt: string;
  opportunity: PathReadyOpportunity | null;
};

export type SavedSearch = {
  _id: string;
  name: string;
  category: OpportunityCategory | 'all';
  search: string;
  filters: Record<string, string[]>;
};

export type ChecklistRecord = {
  _id: string;
  documentKey: string;
  name: string;
  status: 'Prepared' | 'Missing';
  isCustom: boolean;
  includeInReadiness: boolean;
};

export type PathReadyProfile = {
  phone: string;
  dateOfBirth: string;
  address: string;
  province: string;
  city: string;
  educationLevel: string;
  classOrDegree: string;
  institution: string;
  department: string;
  semester: string;
  studentId: string;
  marksOrCGPA: string;
  graduationYear: string | number;
  skills: string[];
  experience: string;
  interests: string[];
  languages: string[];
  portfolioUrl: string;
  linkedInUrl: string;
  preferences?: {
    language: 'English' | 'اردو';
    reminders: boolean[];
  };
};

export type AdminOpportunity = {
  _id: string;
  category: OpportunityCategory;
  title: string;
  provider: string;
  summary?: string;
  sourceUrl?: string;
  officialUrl?: string;
  published: boolean;
  verified: boolean;
  eligibilityCriteria?: EligibilityCriterion[];
  requiredDocuments?: RequiredDocument[];
};

export type UserReport = {
  _id: string;
  reportType: 'expired' | 'incorrect' | 'broken_link' | 'feedback';
  description: string;
  status: 'open' | 'reviewing' | 'resolved';
};

export function getUserProfile(token: string) {
  return authenticatedRequest<Partial<PathReadyProfile>>(token, '/users/me/profile', 'GET');
}

export function getAdminOpportunities(token: string) {
  return authenticatedRequest<AdminOpportunity[]>(token, '/admin/opportunities', 'GET');
}

export function createAdminOpportunity(token: string, value: Record<string, unknown>) {
  return authenticatedRequest<AdminOpportunity>(token, '/admin/opportunities', 'POST', value);
}

export function updateAdminOpportunity(
  token: string,
  id: string,
  value: Record<string, unknown>,
) {
  return authenticatedRequest<AdminOpportunity>(
    token,
    `/admin/opportunities/${encodeURIComponent(id)}`,
    'PUT',
    value,
  );
}

export function verifyAdminOpportunity(token: string, id: string) {
  return authenticatedRequest<AdminOpportunity>(
    token,
    `/admin/opportunities/${encodeURIComponent(id)}/verify`,
    'POST',
  );
}

export function deleteAdminOpportunity(token: string, id: string) {
  return authenticatedRequest<{ deleted: boolean }>(
    token,
    `/admin/opportunities/${encodeURIComponent(id)}`,
    'DELETE',
  );
}

export function getAdminReports(token: string) {
  return authenticatedRequest<UserReport[]>(token, '/admin/reports', 'GET');
}

export function updateReportStatus(token: string, id: string, status: 'reviewing' | 'resolved') {
  return authenticatedRequest<UserReport>(
    token,
    `/admin/reports/${encodeURIComponent(id)}`,
    'PUT',
    { status },
  );
}

export function reportOpportunity(
  token: string,
  report: {
    reportType: UserReport['reportType'];
    description: string;
    opportunityId?: string;
  },
) {
  return authenticatedRequest<UserReport>(token, '/users/me/reports', 'POST', report);
}

export function saveUserProfile(token: string, profile: Partial<PathReadyProfile>) {
  return authenticatedRequest<Partial<PathReadyProfile>>(token, '/users/me/profile', 'PUT', profile);
}

export function updateAccount(
  token: string,
  account: { name: string; email: string },
) {
  return authenticatedRequest<{
    id: string;
    name: string;
    email: string;
    role?: 'user' | 'admin';
    academicProfile?: { qualification: string; fieldOfStudy: string };
  }>(token, '/users/me/account', 'PUT', account);
}

export function exportAccountData(token: string) {
  return authenticatedRequest<Record<string, unknown>>(token, '/users/me/data-export', 'GET');
}

export function deleteAccountData(token: string) {
  return authenticatedRequest<{ deleted: boolean }>(token, '/users/me/account', 'DELETE');
}

export function getOpportunities(
  search = '',
  category?: OpportunityCategory,
  filters: Record<string, string[]> = {},
) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (category) params.set('category', category);
  for (const [key, values] of Object.entries(filters)) {
    values.filter(Boolean).forEach((value) => params.append(key, value));
  }
  const query = params.toString();
  return apiRequest<PathReadyOpportunity[]>(`/opportunities${query ? `?${query}` : ''}`);
}

export function getOpportunity(category: OpportunityCategory, id: string) {
  return apiRequest<PathReadyOpportunity>(
    `/opportunities/${category}/${encodeURIComponent(id)}`,
  );
}

function authenticatedRequest<T>(
  token: string,
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
) {
  return apiRequest<T>(path, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function getSavedOpportunities(token: string) {
  return authenticatedRequest<SavedOpportunity[]>(token, '/users/me/saved', 'GET');
}

export function saveOpportunity(
  token: string,
  category: OpportunityCategory,
  opportunityId: string,
) {
  return authenticatedRequest<{ id: string }>(token, '/users/me/saved', 'POST', {
    category,
    opportunityId,
  });
}

export function removeSavedOpportunity(token: string, savedId: string) {
  return authenticatedRequest<{ removed: boolean }>(
    token,
    `/users/me/saved/${encodeURIComponent(savedId)}`,
    'DELETE',
  );
}

export function getSavedSearches(token: string) {
  return authenticatedRequest<SavedSearch[]>(token, '/users/me/saved-searches', 'GET');
}

export function createSavedSearch(
  token: string,
  search: Omit<SavedSearch, '_id'>,
) {
  return authenticatedRequest<SavedSearch>(token, '/users/me/saved-searches', 'POST', search);
}

export function removeSavedSearch(token: string, searchId: string) {
  return authenticatedRequest<{ removed: boolean }>(
    token,
    `/users/me/saved-searches/${encodeURIComponent(searchId)}`,
    'DELETE',
  );
}

export function getTracker(token: string) {
  return authenticatedRequest<{
    _id: string;
    opportunityType: OpportunityCategory;
    opportunity: string;
    status: TrackerStatus;
    notes?: string;
    outcomeFeedback?: string;
  }[]>(token, '/users/me/tracker', 'GET');
}

export function updateTracker(
  token: string,
  category: OpportunityCategory,
  opportunityId: string,
  status: TrackerStatus,
  notes = '',
  outcomeFeedback = '',
) {
  return authenticatedRequest(token, '/users/me/tracker', 'PUT', {
    category,
    opportunityId,
    status,
    notes,
    outcomeFeedback,
  });
}

export function getChecklist(token: string, opportunityId: string) {
  return authenticatedRequest<ChecklistRecord[]>(
    token,
    `/users/me/checklists/${encodeURIComponent(opportunityId)}`,
    'GET',
  );
}

export function updateChecklistItem(
  token: string,
  opportunityId: string,
  item: {
    documentKey: string;
    name: string;
    status: 'Prepared' | 'Missing';
    isCustom?: boolean;
    includeInReadiness?: boolean;
  },
) {
  return authenticatedRequest<ChecklistRecord>(
    token,
    `/users/me/checklists/${encodeURIComponent(opportunityId)}`,
    'PUT',
    item,
  );
}
