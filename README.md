# Rite-Up

A writing-centered social platform for sharing stories and reflections. Built with Node.js, Express, HTML, CSS, JavaScript, and a MySQL-compatible database.

## Features

- Registration, login, logout, and signed HttpOnly session cookies
- A responsive community feed: publish, search, paginate, edit and delete your own posts
- Server-side password hashing, parameterized database queries, ownership checks, safe text rendering, input validation and security headers
- A database health endpoint at `/health`

## Local development

1. Install Node.js 20 or later.
2. Run `npm ci`.
3. Copy `.env.example` to `.env`; fill in your private database settings and generate a private session secret with `openssl rand -hex 32`.
4. On a new database, execute `db_ddl.sql` using a database administrator. If the existing `riteup` database already has User, Post and Likes, do not recreate or delete it.
5. Run `npm test` and `npm start`; open http://localhost:3000.
6. Verify http://localhost:3000/health returns `{"status":"ok"}`.

Never commit your .env file, connection string, password or session secret. For a remote database set MYSQL_SSL=true. TLS certificate verification is enabled.

## Deploy to Vercel + TiDB Cloud

Use the existing free MySQL-compatible TiDB Starter instance and the existing Vercel project. No upgrade is required for this initial setup.

1. Back up the existing database if it contains data. Confirm the three tables with `SHOW TABLES FROM riteup;`.
2. In TiDB, create a separate database application account with only SELECT, INSERT, UPDATE and DELETE grants on riteup.*. Use a strong unique password; keep the root account for administration. Copy the application user's full prefixed connection username from the TiDB Connect dialog. Do not use the root credentials in the application.
3. In the Vercel project, open Settings → Environment Variables. Add the following for Preview and Production (use private values, preferably separately generated secrets for each environment):

| Name | Value |
| --- | --- |
| MYSQL_HOST | Host from TiDB Connect |
| MYSQL_PORT | 4000 |
| MYSQL_DB | riteup |
| MYSQL_USERNAME | Full application connection username |
| MYSQL_PSWD | Application database password |
| MYSQL_SSL | true |
| SESSION_SECRET | Random private secret, at least 32 characters |
| APP_ORIGIN | Optional; omit for initial preview |

4. Replace the old source on a new Git branch, leaving the existing main branch intact while testing. Include the updated package-lock.json. Do not upload node_modules, .env or credential files. The Express entry point is index.js and exports the application.
5. Deploy the branch as a Vercel preview with the repository root as the root directory. Check /health. If it returns 503, check database configuration, TLS and TiDB network access. Your laptop's allowed IP is not necessarily the Vercel function's IP. Do not disable certificate verification or expose the administrative account to work around networking issues.
6. On preview, register a new account, log in, publish a test story, search, edit it, delete it, sign out, and verify another user cannot modify your posts. Test mobile layout. Use disposable demo data.
7. After confirming the preview, merge the branch and test the production URL again.

If any credentials were present in a previously public commit, rotate them even after removing them from the current files. The original project used plaintext passwords; existing legacy accounts cannot authenticate against the new password hashing scheme. Do not retain or migrate plaintext passwords without a secure reset plan.

## Automated checks

`npm test` runs unit and HTTP integration tests using mocked database operations. The UI was also smoke-tested locally with mocked data. A real TiDB connection and Vercel deployment must still be verified. The Likes table is preserved; the redesigned UI does not yet implement reactions.

Future production hardening: distributed login and registration rate limits, email verification, password recovery, revocable sessions, moderation, and live integration tests.

## Photo attachment upgrade

Run the two non-destructive ALTER TABLE statements in `migrations/002-story-photos.sql` as the database administrator before deploying this version. The existing schema and stories are preserved.

One optional image per story (JPEG, PNG or WebP from the browser) is resized and converted to JPEG in the browser. The server authenticates the request, validates, decodes and re-encodes the image at a maximum of 512 KiB, and stores it with an optional image description in TiDB. Images are served separately to signed-in readers; the feed response does not contain image bytes. Authors can replace/remove the image as part of editing or delete it by deleting the story. This lightweight approach avoids an extra storage account; migrate image storage to private object storage and add per-user storage quotas before running a large public community. Uploads share the existing TiDB usage limits.
