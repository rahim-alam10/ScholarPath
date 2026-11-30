# ScholarPath backend

A Node.js REST API backed by MongoDB and Mongoose.

## Structure

- `server.js` — process entry point.
- `src/app.js` — HTTP server setup and error handling.
- `src/routes.js` — maps HTTP methods and paths to controllers.
- `src/controllers/` — validates requests and builds API responses.
- `src/services/` — authentication and session behavior.
- `src/repositories/` — MongoDB-backed data access.
- `src/models/` — Mongoose models for users, profiles, five-category
  opportunities, saved items, applications, checklists, reports, and admin audit
  records.
- `src/config/database.js` — MongoDB connection lifecycle.
- `src/http/` — JSON request and response helpers.
- `src/errors/` — HTTP errors with status codes.
- `src/config.js` — loads `backend/.env` and shared settings.

## Run

Requires Node.js 18 or newer.

```sh
cd backend
npm install
npm start
```

Set these values in `backend/.env`:

```env
PORT=3000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/
DATABASE_NAME=ScholarPath
RESEND_API_KEY=<server-only Resend API key>
EMAIL_FROM=PathReady <noreply@example.com>
```

Copy `backend/.env.example` as a starting point and replace the URI placeholders
with your MongoDB connection details. Percent-encode special characters in the
username or password.

The backend also accepts the existing misspelled `MONGODG_URI` variable as a
compatibility fallback; prefer `MONGODB_URI` going forward. Keep `.env` private
and never commit database credentials. The backend loads it automatically.
`DATABASE_NAME` selects the database even if the URI contains a default
database name.

The server listens on port `3000` by default. Set `PORT` to change it. Configure
the app's `EXPO_PUBLIC_API_URL` to the server's reachable address. For the
Android emulator, use `http://127.0.0.1:3000` and start the frontend with
`npm run android` from `frontend`; that script sets up `adb reverse` before
launching Expo. For an iOS simulator or web browser, use
`http://localhost:3000`. For a physical device on the same network, use
`http://<computer-lan-ip>:3000`. Restart Expo after changing the frontend `.env`.

Seed Pakistan-focused scholarship and research programme records for the mobile
app (safe to rerun; records are upserted by slug and the previously seeded HEC
entries are removed):

```sh
npm run seed
```

The mobile app retrieves Pakistan-based scholarship and research records from
MongoDB through `GET /scholarships`, `GET /scholarships/:slug`, `GET /research`,
and `GET /research/:slug`. The API excludes records that are not marked as
Pakistan-based.

The unified PathReady catalogue uses MongoDB `Opportunity` records in five
categories: scholarship, research, admission, internship, and job. Only
published opportunities are visible through the unified catalogue API. Existing
legacy scholarship and research endpoints remain Pakistan-focused.

## Endpoints

- `GET /health` — health check.
- `POST /users/register` — JSON `{ "name", "email", "password" }`; creates an
  account and optional `academicProfile` fields (`qualification`,
  `fieldOfStudy`), then returns
  `{ "token", "user" }`. User and academic profile records are created together
  in a MongoDB transaction.
- `POST /users/login` — JSON `{ "email", "password" }`; returns `{ "token",
  "user" }`, matching the mobile API response type.
- `POST /users/forgot-password` — JSON `{ "email" }`; sends a one-time reset
  code through Resend and returns a generic response without revealing whether
  the account exists. `RESEND_API_KEY` and `EMAIL_FROM` must be configured or
  the API returns `503`.
- `POST /users/reset-password` — JSON `{ "token", "password" }`; replaces the
  account password when the one-time reset token is valid.
- `GET /users/me` — requires `Authorization: Bearer <token>`; returns the
  current user profile.

- `GET /opportunities?category=...&search=...` and
  `GET /opportunities/:category/:id` — unified, published catalogue.
- `GET|PUT /users/me/profile` — read or update the authenticated user profile.
- `PUT /users/me/account` — update the account name and email.
- `GET /users/me/saved`, `POST /users/me/saved`, and
  `DELETE /users/me/saved/:id` — user-owned saved opportunities.
- `GET|POST /users/me/saved-searches` and
  `DELETE /users/me/saved-searches/:id` — save and reuse up to 10 named,
  user-owned filter combinations.
- `GET|PUT /users/me/tracker` — user-owned application tracking and private
  notes.
- `GET|PUT /users/me/checklists/:opportunityId` — user-owned document
  preparation checklist.
- `POST /users/me/reports` — report a listing issue.
- `GET /users/me/data-export` — export MongoDB account and user-owned records.
- `DELETE /users/me/account` — permanently delete the account and its
  user-owned MongoDB records in a transaction. The database must support
  transactions (for example, MongoDB Atlas or a replica set).
- `GET|POST|PUT|DELETE /admin/opportunities...` and
  `GET|PUT /admin/reports...` — administrative listing and report management.
  Public registration cannot create administrators; assign the `admin` role
  only through a trusted operator process.

Login sessions expire after seven days and are held in memory, so a server
restart invalidates existing sessions. Password reset tokens are stored as
SHA-256 hashes in MongoDB, expire after 30 minutes, and are consumed once.
Password hashes and account records are stored in MongoDB; seed scholarship
and research records separately before expecting them to appear in the legacy
app lists.

The mobile app stores the document vault and application form drafts locally.
These files are not uploaded to MongoDB. Its data-export action combines the
MongoDB export with local draft, preference, and vault metadata; document
contents remain local unless the user separately shares them.

Run the API tests with `npm test` from this folder.
