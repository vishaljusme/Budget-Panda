# Budget-Panda engineering instructions

- Preserve React/Vite/JavaScript, IndexedDB, Supabase/PostgreSQL contracts, Node gateway, Android launcher, existing themes and animations. Do not rewrite in Rust.
- Use the verified Git branch, lockfiles and release notes. Read docs/Planner-preview2.md, docs/Design-references.md, docs/High-Spec-testing.md, docs/platform/Release.md and docs/verification/preview2/deployment-checks.md.
- Keep business logic and validation consistent across device and managed profiles. Enforce authorization on the server. Use synthetic fixtures; never disclose actual financial records, credentials, provider IDs, customer receipts or private notes.
- Work incrementally. Preserve stored data and compatibility, use additive migrations and explicit rollback. Test changed behavior and negative authorization paths. Run npm run test:security, npm run test:platform, npm run test:security:browser and npm run audit:release -- dist before delivering a build.
- Review nine deployment controls: access, reset expiry/replay, input, CORS, rate limiting, safe errors, indexes, logs/alerts and rollback. Apply applicable High-Spec and OWASP checks. Distinguish local, simulated, live and unverified evidence.
- No secrets, production configuration or real records in Git, browser bundles or CI. Do not alter deployments, production databases, branches, provider settings or release tags without authorization. Keep production promotion manual.
- Record changes, exact test evidence, limitations, migration/rollback and next actions after each session; keep the private engineering handover out of this public repository.
