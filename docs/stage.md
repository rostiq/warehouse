# Stage environment

Stage is independent of production: Render Free (one Node web service in Frankfurt), Neon Free PostgreSQL 18 (Frankfurt), and the `main` branch. Production stays on Northflank and the `production` branch. Never copy production data or secrets into Stage.

## Render service

- Repository: `rostiq/warehouse`, branch: `main`, root: repository root.
- Build: `npm ci --include=dev && node apps/api/stage.mjs build`
- Start: `node apps/api/stage.mjs start`
- Health check: `/api/ready`
- Auto-deploy: After CI Checks Pass. CI runs on pushes to main as well as pull requests.
- Plan: Free. Idle instances spin down; first request can be slow.
- Variables: `NODE_VERSION=22`, `WAREHOUSE_STAGE=1`, `STAGE_DATABASE_URL` (direct Neon TLS connection to the separately created `warehouse_stage` database, not a pooled URL), `SESSION_SECRET` (new random secret), `STAGE_ADMIN_PASSWORD` (new strong password, at least 16 characters).
- Keep all secret values in Render, never in GitHub source or logs. The admin is created only if absent, with email `stage-admin@warehouse.local`. Changing the bootstrap password variable will not reset an already created account.
- Custom domain: `stage.reservoir.pp.ua` (CNAME to the exact host provided by Render). Do not alter the production DNS record.

Stage serves the SPA and API from one process; API routing, authorization and database operations use the same app as production. On startup, the guarded script migrates only the dedicated Neon database and creates the initial Stage admin if missing. No production credentials or fallback demo password are used. Stage responses have an X-Robots-Tag to discourage indexing.

## Verify

After deploy, verify the dashboard or compare the public `X-Reservoir-Revision` header on the non-cacheable `/api/ready` response to the expected Git commit on `main`. Render supplies the commit SHA through [`RENDER_GIT_COMMIT`](https://render.com/docs/environment-variables). The JSON readiness body is unchanged; require HTTP 200 and `{"ok":true}` as well as the exact header to confirm the deployed revision. No provider credentials are needed for this check. If the header is absent or does not match, verify the dashboard before declaring the deployment complete. Check `/api/health`, login with the Stage admin and create a disposable warehouse transaction. Check that production remains reachable. Stage data is persistent across deploys, but is for testing only.

## Shared demo

The Stage public landing page (`/`) and login screen (`/login`) offer **Try demo**. A successful demo or regular login opens `/app`; the public landing remains accessible without authentication. Only the guarded Stage server registers `GET /api/demo/status` and `POST /api/demo/login`; the production API returns 404 for these routes. The POST accepts same-origin browser requests from the two Stage origins, looks up the fixed active Stage admin, and issues the usual Secure, HttpOnly session cookie for one hour. No password is returned to or sent by the frontend. The UI labels the shared Stage administrator as demo mode even when signing in manually.

This is intentionally a shared administrator account, not a sandbox per visitor. Anyone with the Stage link can change test data and administer Stage accounts. Never store production data, credentials, or personal information in Stage. Deactivating the Stage admin disables demo login. Production uses a separate database and session secret; never reuse either for Stage.
