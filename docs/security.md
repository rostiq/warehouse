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
