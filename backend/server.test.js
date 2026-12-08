const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const { after, before, test } = require('node:test');
const { createServer: createApiServer } = require('./src/app');
const { createOpportunityRepository } = require('./src/repositories/opportunityRepository');
const {
  demoOpportunities: seededCatalogueOpportunities,
  scholarships: seededScholarships,
  researchOpportunities: seededResearch,
  replacedScholarshipSlugs,
  replacedResearchSlugs,
} =
  require('./src/data/opportunities');
const {
  AcademicProfile,
  Application,
  PasswordResetToken,
  ResearchOpportunity,
  SavedSearch,
  SavedOpportunity,
  Scholarship,
} = require('./src/models');
const { createAuthService, toPublicProfile } = require('./src/services/authService');

let server;
let baseUrl;
const sentResetEmails = [];

test('catalogue seeds NOP and requested university admissions with eligibility requirements', () => {
  const slugs = [
    'lums-national-outreach-programme-nop',
    'fast-nuces-undergraduate-admissions',
    'iba-karachi-undergraduate-admissions',
    'lums-undergraduate-admissions',
    'aku-mbbs-admissions',
  ];
  const bySlug = new Map(seededCatalogueOpportunities.map((opportunity) => [opportunity.slug, opportunity]));

  for (const slug of slugs) {
    const opportunity = bySlug.get(slug);
    assert.ok(opportunity, `Expected seeded opportunity ${slug}`);
    assert.equal(opportunity.published, true);
    assert.ok(opportunity.meritCriteria.length > 0, `${slug} should include eligibility requirements`);
    assert.ok(opportunity.sourceUrl, `${slug} should link to an official source`);
  }
  assert.equal(bySlug.get('lums-national-outreach-programme-nop').category, 'scholarship');
});

function createTestUserRepository() {
  const users = new Map();
  const academicProfiles = new Map();
  const passwordResetTokens = new Map();
  return {
    async findByEmail(email) {
      return [...users.values()].find((user) => user.email === email) ?? null;
    },
    async findById(id) {
      return users.get(id) ?? null;
    },
    async create(data, academicProfile) {
      if ([...users.values()].some((user) => user.email === data.email)) {
        return null;
      }
      const user = { id: randomUUID(), ...data };
      users.set(user.id, user);
      const savedAcademicProfile = academicProfile
        ? { user: user.id, ...academicProfile }
        : null;
      if (savedAcademicProfile) academicProfiles.set(user.id, savedAcademicProfile);
      return { user, academicProfile: savedAcademicProfile };
    },
    async findAcademicProfile(userId) {
      return academicProfiles.get(userId) ?? null;
    },
    async updatePassword(userId, passwordData) {
      const user = users.get(userId);
      if (!user) return false;
      Object.assign(user, passwordData);
      return true;
    },
    async createPasswordResetToken(userId, tokenHash, expiresAt) {
      assert.equal(tokenHash.length, 64);
      passwordResetTokens.set(tokenHash, { user: userId, expiresAt });
    },
    async consumePasswordResetToken(tokenHash) {
      const record = passwordResetTokens.get(tokenHash);
      if (!record || record.expiresAt <= new Date()) return null;
      passwordResetTokens.delete(tokenHash);
      return record;
    },
    async deletePasswordResetTokensForUser(userId) {
      for (const [tokenHash, record] of passwordResetTokens) {
        if (record.user === userId) passwordResetTokens.delete(tokenHash);
      }
    },
  };
}

function createTestOpportunityRepository() {
  const scholarships = [{
    _id: { toString: () => 'scholarship-id' },
    slug: 'lums-national-outreach-programme-nop',
    title: 'LUMS National Outreach Programme (NOP)',
    provider: 'Lahore University of Management Sciences (LUMS)',
    country: 'Pakistan',
    funding: 'Tuition coverage and monthly stipend',
    degreeLevels: ['Undergraduate'],
    fieldsOfStudy: [],
    eligibilityCriteria: ['Financial need assessed by the university'],
  }];
  const research = [{
    _id: { toString: () => 'research-id' },
    slug: 'demo-urdu-learning-tools-research',
    title: 'Demo: Urdu Learning Tools Research',
    institution: 'ScholarPath Demo Research Lab, Lahore',
    country: 'Pakistan',
    kind: 'University research grant',
    funding: 'Competitive grant awarded to the host university',
    topics: ['Science', 'Technology'],
    description: 'Pakistani university research teams may include graduate students.',
  }];
  return {
    async listScholarships() {
      return scholarships;
    },
    async findScholarship(slug) {
      return scholarships.find((item) => item.slug === slug) ?? null;
    },
    async listResearch() {
      return research;
    },
    async findResearch(slug) {
      return research.find((item) => item.slug === slug) ?? null;
    },
  };
}

function createTestPathReadyRepository() {
  const opportunities = [{
    _id: 'opportunity-1',
    category: 'internship',
    title: 'Research Internship',
    provider: 'Test University',
    requiredDocuments: [{ _id: 'document-1', name: 'CV', isMandatory: true }],
    published: true,
  }];
  const profiles = new Map();
  const saved = new Map();
  const applications = new Map();
  const checklist = new Map();
  const savedSearches = new Map();
  return {
    async listOpportunities({ category, search } = {}) {
      return opportunities.filter((item) =>
        (!category || item.category === category)
        && (!search || item.title.toLowerCase().includes(search.toLowerCase())));
    },
    async findOpportunity(category, identifier) {
      return opportunities.find((item) => item.category === category && item._id === identifier) ?? null;
    },
    async getProfile(userId) {
      return profiles.get(userId) ?? null;
    },
    async exportAccountData(userId) {
      return {
        account: { id: userId, email: 'pathready@example.com' },
        savedOpportunities: saved.get(userId) ?? [],
        applications: applications.get(userId) ?? [],
        checklists: [],
        reports: [],
        savedSearches: savedSearches.get(userId) ?? [],
      };
    },
    async deleteAccount(userId) {
      profiles.delete(userId);
      saved.delete(userId);
      applications.delete(userId);
      savedSearches.delete(userId);
      for (const key of checklist.keys()) {
        if (key.startsWith(`${userId}:`)) checklist.delete(key);
      }
      return true;
    },
    async updateAccount(userId, value) {
      return { id: userId, ...value };
    },
    async updateProfile(userId, value) {
      const profile = { user: userId, ...value };
      profiles.set(userId, profile);
      return profile;
    },
    async listSaved(userId) {
      return saved.get(userId) ?? [];
    },
    async saveOpportunity(userId, category, opportunityId) {
      if (!await this.findOpportunity(category, opportunityId)) return null;
      const items = saved.get(userId) ?? [];
      const item = { id: 'saved-1', category, opportunityId };
      saved.set(userId, [...items.filter((entry) => entry.opportunityId !== opportunityId), item]);
      return item;
    },
    async removeSaved(userId, savedId) {
      const items = saved.get(userId) ?? [];
      const remaining = items.filter((entry) => entry.id !== savedId);
      saved.set(userId, remaining);
      return remaining.length !== items.length;
    },
    async listSavedSearches(userId) {
      return savedSearches.get(userId) ?? [];
    },
    async createSavedSearch(userId, search) {
      const items = savedSearches.get(userId) ?? [];
      if (items.some((item) => item.name === search.name)) return { duplicateName: true };
      const record = { id: 'search-1', ...search };
      savedSearches.set(userId, [...items, record]);
      return { record };
    },
    async removeSavedSearch(userId, searchId) {
      const items = savedSearches.get(userId) ?? [];
      const remaining = items.filter((item) => item.id !== searchId);
      savedSearches.set(userId, remaining);
      return remaining.length !== items.length;
    },
    async listApplications(userId) {
      return applications.get(userId) ?? [];
    },
    async updateApplication(userId, value) {
      const entry = { ...value, user: userId };
      applications.set(userId, [entry]);
      return entry;
    },
    async listChecklist(userId, opportunityId) {
      return checklist.get(`${userId}:${opportunityId}`) ?? [];
    },
    async updateChecklistItem(userId, opportunityId, value) {
      if (!await this.findOpportunity('internship', opportunityId)) return null;
      const entry = { ...value, user: userId, opportunity: opportunityId };
      checklist.set(`${userId}:${opportunityId}`, [entry]);
      return entry;
    },
  };
}

before(async () => {
  server = await createApiServer({
    userRepository: createTestUserRepository(),
    opportunityRepository: createTestOpportunityRepository(),
    pathReadyRepository: createTestPathReadyRepository(),
    emailService: {
      isConfigured: () => true,
      async sendPasswordResetEmail(email, token) {
        sentResetEmails.push({ email, token });
      },
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('health endpoint responds successfully', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('CORS preflight allows frontend write methods', async () => {
  const response = await fetch(`${baseUrl}/users/me/profile`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:8081',
      'Access-Control-Request-Method': 'PUT',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });
  assert.equal(response.status, 204);
  assert.match(response.headers.get('access-control-allow-methods') ?? '', /PUT/);
  assert.match(response.headers.get('access-control-allow-methods') ?? '', /DELETE/);
});

test('registration, login, and authenticated profile work', async () => {
  const registration = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Alex Morgan',
      email: 'alex@example.com',
      password: 'secure-password',
      academicProfile: {
        qualification: 'Bachelor of Science',
        fieldOfStudy: 'Computer Science',
        cgpa: 3.75,
        englishTest: 'IELTS',
        englishScore: '7.5',
        targetCountries: ['Germany', 'Canada'],
      },
    }),
  });
  assert.equal(registration.status, 201);
  const registrationResult = await registration.json();
  assert.deepEqual(registrationResult.user, {
    id: registrationResult.user.id,
    email: 'alex@example.com',
    name: 'Alex Morgan',
    academicProfile: {
      qualification: 'Bachelor of Science',
      fieldOfStudy: 'Computer Science',
    },
  });
  assert.equal(typeof registrationResult.token, 'string');
  assert.deepEqual(registrationResult.user.academicProfile, {
    qualification: 'Bachelor of Science',
    fieldOfStudy: 'Computer Science',
  });

  const duplicate = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Alex Morgan',
      email: 'ALEX@example.com',
      password: 'secure-password',
    }),
  });
  assert.equal(duplicate.status, 409);

  const login = await fetch(`${baseUrl}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alex@example.com', password: 'secure-password' }),
  });
  assert.equal(login.status, 200);
  const loginResult = await login.json();
  assert.deepEqual(loginResult.user.academicProfile, registrationResult.user.academicProfile);

  const profile = await fetch(`${baseUrl}/users/me`, {
    headers: { Authorization: `Bearer ${loginResult.token}` },
  });
  assert.equal(profile.status, 200);
  assert.deepEqual(await profile.json(), registrationResult.user);
});

test('PathReady profile and catalogue APIs require auth where user data is involved', async () => {
  const anonymousProfile = await fetch(`${baseUrl}/users/me/profile`);
  assert.equal(anonymousProfile.status, 401);
  const anonymousAdmin = await fetch(`${baseUrl}/admin/opportunities`);
  assert.equal(anonymousAdmin.status, 401);

  const registration = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'PathReady User',
      email: 'pathready@example.com',
      password: 'Path-ready!',
    }),
  });
  const { token } = await registration.json();
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const profileUpdate = await fetch(`${baseUrl}/users/me/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      educationLevel: 'Undergraduate',
      province: 'Punjab',
      skills: ['Research', 'Writing'],
      preferences: { language: 'English', reminders: [false, true, false] },
    }),
  });
  assert.equal(profileUpdate.status, 200);
  assert.deepEqual((await profileUpdate.json()).skills, ['Research', 'Writing']);
  const invalidPreferences = await fetch(`${baseUrl}/users/me/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ preferences: { reminders: ['yes', false, false] } }),
  });
  assert.equal(invalidPreferences.status, 400);

  const accountUpdate = await fetch(`${baseUrl}/users/me/account`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ name: 'Updated PathReady User', email: 'updated@example.com' }),
  });
  assert.equal(accountUpdate.status, 200);
  assert.equal((await accountUpdate.json()).name, 'Updated PathReady User');

  const opportunities = await fetch(`${baseUrl}/opportunities?category=internship&search=research`);
  assert.equal(opportunities.status, 200);
  assert.equal((await opportunities.json()).length, 1);

  const saved = await fetch(`${baseUrl}/users/me/saved`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ category: 'internship', opportunityId: 'opportunity-1' }),
  });
  assert.equal(saved.status, 201);
  assert.equal((await saved.json()).opportunityId, 'opportunity-1');

  const savedSearch = await fetch(`${baseUrl}/users/me/saved-searches`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: 'Research in Punjab',
      category: 'research',
      search: 'climate',
      filters: { province: ['Punjab'], field: ['Environmental Science'] },
    }),
  });
  assert.equal(savedSearch.status, 201);
  assert.equal((await savedSearch.json()).name, 'Research in Punjab');
  const savedSearches = await fetch(`${baseUrl}/users/me/saved-searches`, { headers });
  assert.equal((await savedSearches.json()).length, 1);
  const invalidSavedSearch = await fetch(`${baseUrl}/users/me/saved-searches`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: 'Invalid search',
      category: 'all',
      filters: { unsupported: ['value'] },
    }),
  });
  assert.equal(invalidSavedSearch.status, 400);

  for (const [status, outcomeFeedback] of [
    ['Accepted', 'Strong academic record and interview.'],
    ['Rejected', 'The cohort was full this year.'],
  ]) {
    const trackerUpdate = await fetch(`${baseUrl}/users/me/tracker`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        category: 'internship',
        opportunityId: 'opportunity-1',
        status,
        outcomeFeedback,
      }),
    });
    assert.equal(trackerUpdate.status, 200);
    assert.equal((await trackerUpdate.json()).outcomeFeedback, outcomeFeedback);

    const tracker = await fetch(`${baseUrl}/users/me/tracker`, { headers });
    assert.equal((await tracker.json())[0].outcomeFeedback, outcomeFeedback);
  }

  const oversizedFeedback = await fetch(`${baseUrl}/users/me/tracker`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      category: 'internship',
      opportunityId: 'opportunity-1',
      status: 'Rejected',
      outcomeFeedback: 'x'.repeat(2001),
    }),
  });
  assert.equal(oversizedFeedback.status, 400);
});

test('users can export and permanently delete their account data', async () => {
  const registration = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Privacy Test User',
      email: `privacy-${randomUUID()}@example.com`,
      password: 'Path-ready!',
    }),
  });
  const { token } = await registration.json();
  const headers = { Authorization: `Bearer ${token}` };

  const exportResponse = await fetch(`${baseUrl}/users/me/data-export`, { headers });
  assert.equal(exportResponse.status, 200);
  assert.ok((await exportResponse.json()).account);

  const deleteResponse = await fetch(`${baseUrl}/users/me/account`, {
    method: 'DELETE',
    headers,
  });
  assert.equal(deleteResponse.status, 200);
  assert.deepEqual(await deleteResponse.json(), { deleted: true });

  const afterDelete = await fetch(`${baseUrl}/users/me/data-export`, { headers });
  assert.equal(afterDelete.status, 401);
});

test('rejects invalid credentials and unauthenticated profile access', async () => {
  const login = await fetch(`${baseUrl}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alex@example.com', password: 'wrong-password' }),
  });
  assert.equal(login.status, 401);

  const profile = await fetch(`${baseUrl}/users/me`);
  assert.equal(profile.status, 401);

  const legacyPasswordLogin = await fetch(`${baseUrl}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'unknown@example.com', password: 'password' }),
  });
  assert.equal(legacyPasswordLogin.status, 401);
});

test('password reset changes the account password', async () => {
  const users = new Map();
  const resetTokens = new Map();
  const repository = {
    async findByEmail(email) {
      return [...users.values()].find((user) => user.email === email) ?? null;
    },
    async create(data) {
      const user = { id: randomUUID(), ...data };
      users.set(user.id, user);
      return { user, academicProfile: null };
    },
    async updatePassword(userId, passwordData) {
      const user = users.get(userId);
      if (!user) return false;
      Object.assign(user, passwordData);
      return true;
    },
    async createPasswordResetToken(userId, tokenHash, expiresAt) {
      resetTokens.set(tokenHash, { user: userId, expiresAt });
    },
    async consumePasswordResetToken(tokenHash) {
      const record = resetTokens.get(tokenHash);
      if (!record || record.expiresAt <= new Date()) return null;
      resetTokens.delete(tokenHash);
      return record;
    },
    async deletePasswordResetTokensForUser(userId) {
      for (const [tokenHash, record] of resetTokens) {
        if (record.user === userId) resetTokens.delete(tokenHash);
      }
    },
  };
  const authService = createAuthService(repository);
  await authService.register({
    email: 'reset@example.com',
    password: 'Old-password!',
    name: 'Reset User',
  });
  const token = await authService.requestPasswordReset('reset@example.com');
  assert.equal(typeof token, 'string');
  assert.equal(await authService.resetPassword(token, 'New-password!'), true);
  assert.equal(await authService.authenticate('reset@example.com', 'Old-password!'), null);
  assert.ok(await authService.authenticate('reset@example.com', 'New-password!'));
  assert.equal(await authService.resetPassword(token, 'Another-password!'), false);
});

test('forgot-password sends reset email without returning the token or revealing account existence', async () => {
  const email = `forgot-${randomUUID()}@example.com`;
  const registration = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Forgot Password', email, password: 'Old-password!' }),
  });
  assert.equal(registration.status, 201);

  const forgotResponse = await fetch(`${baseUrl}/users/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(forgotResponse.status, 200);
  const responseBody = await forgotResponse.json();
  assert.equal('token' in responseBody, false);
  assert.equal(sentResetEmails.at(-1).email, email);

  const unknownAccount = await fetch(`${baseUrl}/users/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `missing-${randomUUID()}@example.com` }),
  });
  assert.equal(unknownAccount.status, 200);
  assert.equal((await unknownAccount.json()).message, responseBody.message);
});

test('forgot-password reports missing email configuration', async () => {
  const unconfiguredServer = await createApiServer({
    emailService: { isConfigured: () => false, async sendPasswordResetEmail() {} },
  });
  await new Promise((resolve) => unconfiguredServer.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${unconfiguredServer.address().port}/users/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'person@example.com' }),
    });
    assert.equal(response.status, 503);
  } finally {
    await new Promise((resolve, reject) => {
      unconfiguredServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('registration requires a strong password but login does not impose new password rules', async () => {
  const weakRegistration = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Weak Password',
      email: 'weak@example.com',
      password: 'password',
    }),
  });

  assert.equal(weakRegistration.status, 400);
  assert.deepEqual(await weakRegistration.json(), {
    error: 'Password must include at least one special character.',
  });

  const shortRegistration = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Short Password',
      email: 'short@example.com',
      password: 'Ab1!',
    }),
  });
  assert.equal(shortRegistration.status, 400);
  assert.deepEqual(await shortRegistration.json(), {
    error: 'Password must be at least 8 characters.',
  });
});

test('registration rejects academic profiles with invalid qualification types', async () => {
  const response = await fetch(`${baseUrl}/users/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Invalid Qualification',
      email: 'invalid-qualification@example.com',
      password: 'good-pass!',
      academicProfile: { qualification: 123 },
    }),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'qualification must be a string.',
  });
});

test('rejects invalid request bodies with a client error', async () => {
  const response = await fetch(`${baseUrl}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'null',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'Request body must be a JSON object.',
  });
});

test('Mongoose models enforce core app data constraints', () => {
  assert.equal(AcademicProfile.schema.path('cgpa'), undefined);
  assert.equal(AcademicProfile.schema.path('englishTest'), undefined);
  assert.equal(AcademicProfile.schema.path('englishScore'), undefined);
  assert.equal(AcademicProfile.schema.path('targetCountries'), undefined);

  const scholarship = new Scholarship({ title: 'Scholarship' });
  assert.ok(scholarship.validateSync().errors.provider);

  const research = new ResearchOpportunity({ title: 'Research project' });
  assert.ok(research.validateSync().errors.institution);
  assert.equal(ResearchOpportunity.schema.path('supervisorName'), undefined);

  const internationalScholarship = new Scholarship({
    title: 'Outside Pakistan',
    provider: 'Test provider',
    country: 'Germany',
  });
  assert.equal(internationalScholarship.validateSync().errors.country.kind, 'enum');

  const application = new Application({
    user: new mongoose.Types.ObjectId(),
    opportunityType: 'scholarship',
    opportunity: new mongoose.Types.ObjectId(),
    status: 'unknown',
  });
  assert.equal(application.validateSync().errors.status.kind, 'enum');

  const saved = new SavedOpportunity({
    user: new mongoose.Types.ObjectId(),
    opportunityType: 'research',
    opportunity: new mongoose.Types.ObjectId(),
  });
  assert.equal(saved.validateSync(), undefined);

  const savedSearch = new SavedSearch({
    user: new mongoose.Types.ObjectId(),
    name: 'Punjab research',
    category: 'research',
    filters: { province: ['Punjab'] },
  });
  assert.equal(savedSearch.validateSync(), undefined);

  const resetToken = new PasswordResetToken({
    user: new mongoose.Types.ObjectId(),
    tokenHash: 'a'.repeat(64),
    expiresAt: new Date(Date.now() + 1000),
  });
  assert.equal(resetToken.validateSync(), undefined);
  assert.ok(PasswordResetToken.schema.indexes().some(([, options]) => options.expireAfterSeconds === 0));
});

test('public profile serializes MongoDB document identifiers', () => {
  const id = randomUUID();
  assert.deepEqual(
    toPublicProfile({ _id: { toString: () => id }, email: 'alex@example.com', name: 'Alex' }),
    { id, email: 'alex@example.com', name: 'Alex' },
  );
});

test('login sessions use MongoDB identifiers from lean user records', async () => {
  const id = new mongoose.Types.ObjectId();
  const user = { _id: id, email: 'alex@example.com', name: 'Alex' };
  const authService = createAuthService({
    async findById(userId) {
      assert.equal(userId, id.toString());
      return user;
    },
    async findAcademicProfile() {
      return null;
    },
  });

  const token = authService.createSession(user);
  assert.equal(await authService.getUserForToken(token), user);
});

test('opportunity APIs return database-backed items by slug', async () => {
  const scholarshipList = await fetch(`${baseUrl}/scholarships`);
  assert.equal(scholarshipList.status, 200);
  const scholarships = await scholarshipList.json();
  assert.equal(scholarships.length, 1);
  assert.equal(scholarships[0].id, 'scholarship-id');
  assert.equal(scholarships[0].slug, 'lums-national-outreach-programme-nop');
  assert.equal(scholarships[0].country, 'Pakistan');
  assert.equal('_id' in scholarships[0], false);

  const scholarshipDetail = await fetch(`${baseUrl}/scholarships/lums-national-outreach-programme-nop`);
  assert.equal(scholarshipDetail.status, 200);
  assert.equal((await scholarshipDetail.json()).provider, 'Lahore University of Management Sciences (LUMS)');

  const researchList = await fetch(`${baseUrl}/research`);
  assert.equal(researchList.status, 200);
  const opportunities = await researchList.json();
  assert.equal(opportunities[0].title, 'Demo: Urdu Learning Tools Research');
  assert.equal(opportunities[0].country, 'Pakistan');

  const researchDetail = await fetch(`${baseUrl}/research/demo-urdu-learning-tools-research`);
  assert.equal(researchDetail.status, 200);
  assert.equal((await researchDetail.json()).country, 'Pakistan');

  const missing = await fetch(`${baseUrl}/research/not-in-database`);
  assert.equal(missing.status, 404);
});

test('opportunity repository restricts lists and details to Pakistan', async () => {
  const filters = [];
  const model = {
    find(filter) {
      filters.push(filter);
      return {
        sort() { return this; },
        lean() { return this; },
        exec: async () => [],
      };
    },
    findOne(filter) {
      filters.push(filter);
      return {
        lean() { return this; },
        exec: async () => null,
      };
    },
  };
  const repository = createOpportunityRepository({
    ScholarshipModel: model,
    ResearchOpportunityModel: model,
  });

  await repository.listScholarships();
  await repository.findScholarship('outside-pakistan');
  await repository.listResearch();
  await repository.findResearch('outside-pakistan');

  assert.equal(filters.length, 4);
  for (const filter of filters) {
    assert.equal(filter.country.test('Pakistan'), true);
    assert.equal(filter.country.test('Germany'), false);
  }
});

test('seeded scholarship and research records are Pakistan-based', () => {
  assert.ok(seededScholarships.length > 0);
  assert.ok(seededResearch.length > 0);
  assert.ok([...seededScholarships, ...seededResearch].every(
    (opportunity) => opportunity.country === 'Pakistan',
  ));
  assert.deepEqual(seededScholarships.map(({ title }) => title), [
    'LUMS National Outreach Programme (NOP)',
    'IBA National Talent Hunt Program (NTHP)',
  ]);
  assert.equal(seededResearch.length, 2);
  assert.ok(seededResearch.every(({ title, description }) => (
    title.startsWith('Demo:') && description.includes('fictional sample listing')
  )));
  assert.ok(replacedScholarshipSlugs.includes('hec-need-based-scholarship'));
  assert.ok(replacedResearchSlugs.includes('hec-national-research-program-universities'));
});
