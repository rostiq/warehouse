# Dependency security

## Runtime audit

CI runs `npm audit --omit=dev --audit-level=high` in the required build job.
High or critical advisories in the runtime dependency graph block merging.
Advisories can change independently of the lockfile; re-run the audit when
triaging failures.

The API uses the Prisma 8 contract runtime via `@prisma/orm-postgres`. The
unused Prisma 7 `@prisma/client` dependency was removed after checking the
repository's imports. This also removed its optional peer chain from the
runtime dependency graph.

## Open development-toolchain finding

The full dependency audit still reports high-severity advisories for
`tar@7.5.24` through `@mapbox/node-pre-gyp@2.0.3`, a transitive dependency of
the Prisma CLI toolchain. See [GHSA-9239-v992-p74f](https://github.com/advisories/GHSA-9239-v992-p74f)
and the advisory list from `npm audit`.

A forced upgrade to tar 8 is not used: the current parent uses Node stream
extraction and callback-based archive creation, APIs that tar 8 removed.
Track the parent/toolchain update and remove the finding when a compatible
version is available. The runtime audit passing is not the same as a fully
clean build environment. Deployments that install development dependencies
for builds or migrations still have this dependency in their toolchain.
Do not process untrusted archives through that toolchain.

No live penetration testing or secret rotation was performed by this change.

## Authentication and request protections

The login endpoint has fixed-window limits of 10 attempts per normalized email
per 15 minutes and 120 requests per minute across the API process. Requests
reserve capacity before authentication; successful authentication resets the
account counter. Rejected attempts return HTTP 429 with `Retry-After` and a
typed error. These limits are intentionally process-local and reset on restart.
They are not a distributed rate limiter; the global quota can also temporarily
affect legitimate users under sustained abuse, and repeated failed attempts can
temporarily lock an account. For multiple replicas use a shared rate-limit
store or a verified edge policy. The server does not trust forwarding headers
for client identity. Password derivation uses asynchronous Node scrypt with the same existing salt:key format and parameters; a missing or malformed stored hash also performs a real derivation before rejection, reducing the obvious account-existence timing difference without claiming constant-time HTTP responses. The global and per-account request limits remain in place. A separate per-process admission cap of two concurrent authentication operations avoids queuing a full burst of expensive derivations on the small instance. Excess work returns 429 with Retry-After: 1 before consuming an account attempt; it still counts toward the global request quota. Slots are released on success, rejection and exceptions.

Authenticated API routes, login and logout reject unsafe browser requests from
untrusted origins or non-same-origin Fetch Metadata. If browser metadata is
absent, direct API clients must send `Content-Type: application/json`, including
bodyless logout. Stage permits its two existing origins; the Stage-only demo
route retains its stricter origin check. The private route cache and origin guard run before parsing JSON bodies. JSON is limited to 100 KiB (the previous Express default); oversized bodies receive coded HTTP 413, malformed JSON 400, both no-store. Foreign-origin mutations are rejected before parsing their JSON body. Browser clients use the same-origin
web proxy. Do not configure untrusted values in `CORS_ORIGIN`.

API and deployed web responses set nosniff, frame denial, no-referrer and
restricted permissions headers. Auth, inventory, health and readiness responses are marked
`Cache-Control: no-store`, including both Stage and the standalone production API. Request logs use only fixed route labels derived from the OpenAPI paths, plus a generic docs label and an unknown-route fallback; query strings, unknown paths, cookies, bodies and credentials are not logged. Swagger retains its dedicated CSP. The deployed SPA uses a separate shared
Content-Security-Policy in both Stage and the production static server:
same-origin scripts, fonts and API connections; same-origin/data images;
no objects, frames, external form submissions, or inline scripts. Inline
styles are allowed for existing accessible headless UI positioning. Shared Zod
schemas initialize in browser JIT-less mode before schema construction to
avoid its eval capability probe; the server keeps its normal configuration. API
responses retain their own headers, including the Swagger policy. Development
Vite is not subject to the deployed HTML policy. Distributed rate limiting
remains a separate hardening task.

Production (including isolated Stage) checks the configured session secret at application startup, rather than appearing ready while login is broken. The existing SESSION_SECRET/JWT_SECRET precedence is retained, but whitespace-only/missing values and the known development fallback are rejected in production. No secret is printed or rotated.

Sessions remain signed stateless cookies; logout clears the browser cookie
but does not revoke an already copied token before its expiry. Account status
and role are checked against the database on protected requests.

## Production web proxy

The standalone web server accepts origin-form request paths, rejects malformed
or ambiguous path encoding and dot segments, and proxies only the API path
boundary. `API_ORIGIN` must be an HTTP(S) origin without credentials, path,
query or fragment; an invalid or absent value returns 502 for API calls while
static pages remain available. Client forwarding identity headers are not
trusted or relayed. Connection-specific headers are filtered in both directions
(including names nominated in the Connection header, per RFC 9110 §7.6.1).
Cookies, request bodies, query strings and API status codes are preserved.

Header and request timeouts are 15 and 30 seconds respectively. The upstream
request has a separate 30-second deadline covering the full response; a timeout
before response headers produces 504, and a timeout or upstream failure after
headers closes the incomplete response. Client disconnects cancel upstream
requests. These values are code defaults in `apps/web/server.constants.mjs`;
revisit the upstream deadline if future exports or streaming endpoints need
longer. The proxy does not support upgrades or tunneling.

Static GET and HEAD requests retain SPA fallback for extensionless page paths;
missing assets return 404, and other static methods return 405. The static root
is expected to contain trusted build artifacts only. Local HTTP fixtures test
these contracts in the required CI job, without contacting production. Render
Stage uses the combined API/static service, so this standalone proxy is tested
locally and in CI rather than by changing Stage's runtime configuration.
