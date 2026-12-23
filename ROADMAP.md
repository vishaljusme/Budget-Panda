# Roadmap

This is a prioritized plan, not a release commitment.

## Release blockers
- [ ] Enforce full derived monthly allocation checks and concurrency consistency on the managed backend; test real tenant roles in authorized staging.
- [ ] Verify nine target deployment checks, actual reset expiry/replay, CORS/rates, alert delivery, backup restore and rollback.
- [ ] Verify CI on GitHub, require passing checks before promotion, and complete review of dependency/CodeQL findings.
- [ ] Confirm Android physical-device upgrade, authentication, offline recovery and accessibility.

## Next
- [ ] Formalize version compatibility across web, gateway, Docker and Android.
- [ ] Expand large-ledger performance, manual accessibility, translations, and export/import coverage.
- [ ] Publish versioned, checksum-verified release artifacts and a software bill of materials after acceptance.
- [ ] Decide project licensing and distribution rights with the owner; validate public support/privacy information.

Preserve the existing architecture and user experience; no Rust rewrite or automatic production deployment.
