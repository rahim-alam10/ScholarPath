const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { tokenTtlMs } = require('../config');

const scryptAsync = promisify(scrypt);

function createAuthService(userRepository) {
  const sessions = new Map();

  async function register({ email, password, name, academicProfile }) {
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scryptAsync(password, salt, 64)).toString('hex');
    return userRepository.create(
      { email, name, salt, passwordHash },
      academicProfile,
    );
  }

  async function authenticate(email, password) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      return null;
    }

    const passwordHash = await scryptAsync(password, user.salt, 64);
    const storedHash = Buffer.from(user.passwordHash, 'hex');
    return storedHash.length === passwordHash.length
      && timingSafeEqual(storedHash, passwordHash)
      ? user
      : null;
  }

  function createSession(user) {
    const token = randomBytes(32).toString('hex');
    sessions.set(token, {
      userId: user.id ?? user._id.toString(),
      expiresAt: Date.now() + tokenTtlMs,
    });
    return token;
  }

  async function getUserForToken(token) {
    const session = sessions.get(token);
    if (!session || session.expiresAt <= Date.now()) {
      if (session) {
        sessions.delete(token);
      }
      return null;
    }
    return userRepository.findById(session.userId);
  }

  function getAcademicProfile(user) {
    return userRepository.findAcademicProfile(user._id ?? user.id);
  }

  function invalidateUserSessions(userId) {
    for (const [token, session] of sessions) {
      if (session.userId === String(userId)) sessions.delete(token);
    }
  }

  async function requestPasswordReset(email) {
    const user = await userRepository.findByEmail(email);
    if (!user) return null;

    const token = randomBytes(32).toString('hex');
    const userId = user.id ?? user._id.toString();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await userRepository.deletePasswordResetTokensForUser(userId);
    await userRepository.createPasswordResetToken(
      userId,
      tokenHash,
      new Date(Date.now() + 30 * 60 * 1000),
    );
    return token;
  }

  async function resetPassword(token, password) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const reset = await userRepository.consumePasswordResetToken(tokenHash);
    if (!reset) return false;

    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scryptAsync(password, salt, 64)).toString('hex');
    const updated = await userRepository.updatePassword(reset.user.toString(), { salt, passwordHash });
    if (updated) invalidateUserSessions(reset.user.toString());
    return updated;
  }

  return {
    register,
    authenticate,
    createSession,
    getUserForToken,
    getAcademicProfile,
    invalidateUserSessions,
    requestPasswordReset,
    resetPassword,
  };
}

function toPublicProfile(user, academicProfile) {
  const profile = {
    id: user.id ?? user._id.toString(),
    email: user.email,
    name: user.name,
  };
  if (user.role) profile.role = user.role;
  if (academicProfile) {
    profile.academicProfile = {
      qualification: academicProfile.qualification ?? academicProfile.degreeLevel ?? '',
      fieldOfStudy: academicProfile.fieldOfStudy ?? '',
    };
  }
  return profile;
}

module.exports = { createAuthService, toPublicProfile };
