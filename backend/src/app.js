const { createServer: createHttpServer } = require('node:http');
const { createUserController } = require('./controllers/userController');
const { createOpportunityController } = require('./controllers/opportunityController');
const { sendJson } = require('./http/json');
const { createUserRepository } = require('./repositories/userRepository');
const { createOpportunityRepository } = require('./repositories/opportunityRepository');
const { createPathReadyRepository } = require('./repositories/pathReadyRepository');
const { createRoutes } = require('./routes');
const { createAuthService } = require('./services/authService');
const { createPathReadyController } = require('./controllers/pathReadyController');
const { createEmailService } = require('./services/emailService');
const { HttpError } = require('./errors/httpError');

async function createServer({
  userRepository = createUserRepository(),
  opportunityRepository = createOpportunityRepository(),
  pathReadyRepository = createPathReadyRepository(),
  emailService = createEmailService(),
} = {}) {
  const authService = createAuthService(userRepository);
  const routes = createRoutes(
    createUserController(authService, emailService),
    createOpportunityController(opportunityRepository),
    createPathReadyController(authService, pathReadyRepository),
  );

  return createHttpServer(async (request, response) => {
    if (request.method === 'OPTIONS') {
      sendJson(response, 204, {});
      return;
    }

    try {
      const url = new URL(request.url, 'http://localhost');
      const route = routes
        .filter((candidate) => candidate.method === request.method)
        .map((candidate) => ({ ...candidate, match: candidate.pattern.exec(url.pathname) }))
        .find((candidate) => candidate.match);
      if (!route) {
        sendJson(response, 404, { error: 'Route not found.' });
        return;
      }

      const identifiers = route.match.slice(1).map((value) => decodeURIComponent(value));
      const result = await route.handler(request, ...identifiers);
      sendJson(response, result.statusCode, result.body);
    } catch (error) {
      if (!(error instanceof HttpError)) {
        console.error('Unhandled API request error:', error);
      }
      sendJson(response, error.statusCode ?? 500, {
        error: error.statusCode ? error.message : 'Internal server error.',
      });
    }
  });
}

module.exports = { createServer };
