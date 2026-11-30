const { HttpError } = require('../errors/httpError');

function createEmailService({
  apiKey = process.env.RESEND_API_KEY,
  from = process.env.EMAIL_FROM,
} = {}) {
  return {
    isConfigured() {
      return Boolean(apiKey && from);
    },

    async sendPasswordResetEmail(email, token) {
      if (!apiKey || !from) {
        throw new HttpError(503, 'Password reset email is not configured on the server.');
      }

      let response;
      try {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [email],
            subject: 'Reset your PathReady password',
            text: `Use this one-time reset code within 30 minutes: ${token}`,
            html: `<p>Use this one-time reset code within 30 minutes:</p><p><strong>${token}</strong></p>`,
          }),
        });
      } catch {
        throw new HttpError(502, 'The password reset email could not be sent. Please try again.');
      }

      if (!response.ok) {
        throw new HttpError(502, 'The password reset email could not be sent. Please try again.');
      }
    },
  };
}

module.exports = { createEmailService };
