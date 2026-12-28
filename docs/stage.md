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

After deploy, verify the dashboard, `/api/health`, `/api/ready`, login with the Stage admin and create a disposable warehouse transaction. Check that production remains reachable. Stage data is persistent across deploys, but is for testing only.
