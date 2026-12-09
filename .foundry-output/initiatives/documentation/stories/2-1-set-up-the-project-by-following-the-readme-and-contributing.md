# Story 2.1: Set up the project by following the README and CONTRIBUTING docs as written

<!-- foundry-story: story_01a25b9c-4293-71de-a38c-aa80ddad138a -->

Depends on: 1.1, 1.2, 1.3

## Story

A new contributor who follows README.md and CONTRIBUTING.md step by step gets a working app, runs every check, and finds the project described as it is today, with nothing stale or missing.

## Acceptance Criteria

- Given the Scripts sections of README.md and CONTRIBUTING.md, when compared with the scripts in package.json, then every documented command exists, and every script a contributor uses (dev, build, start, db:*, test:unit, test:e2e, test:e2e:install, typecheck, lint) is documented with what it does. <!-- ac_01a25b9c-4294-7527-98c2-5c9f81cbddaa -->
- Given the Project structure sections, when compared with the repository tree, then every listed path exists and every top-level folder of src/ and db/ that a contributor touches (including any pages and components added since, such as sign-in) is listed. <!-- ac_01a25b9c-4294-7e40-9d64-92cb0c00c23d -->
- Given the Tech stack, prerequisites and setup steps, when compared with package.json, astro.config.mjs and drizzle.config.ts, then the named tools, versions and environment variables match the code. <!-- ac_01a25b9c-4294-7b0e-92e3-b31ea9b7724f -->
- Given every relative link in README.md and CONTRIBUTING.md, when followed, then it points at a file or heading that exists. <!-- ac_01a25b9c-4294-7dac-bddb-b2587e3885d4 -->
- Given anything found stale, wrong or missing, when the Story is done, then it is fixed in the docs, and the pull request description lists each change and anything checked that needed no change. <!-- ac_01a25b9c-4294-73f5-a367-2f5f5460c921 -->

## Notes

Covers: none

Verify first, then edit only what is wrong or missing: this is a sweep, not a rewrite. Keep the existing tone and section order.

Scope: README.md, CONTRIBUTING.md, and SUPPORT.md / SECURITY.md only where they name commands or paths. Agent instructions under .github/ belong to Story 2.2.

It runs after epic 1, so it also checks what epic 1 wrote (job posting contract, apply flow, local database docs) for consistency with the rest.

Sources of truth: package.json scripts, astro.config.mjs, drizzle.config.ts, db/, src/content.config.ts, src/pages, src/components, src/lib.

Verify with npm run lint and npm run typecheck (docs-only change should leave them green).
