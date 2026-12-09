---
description: 'Vitest unit testing conventions for Caldova Careers'
applyTo: '**/*.test.ts'
---

# Unit testing conventions

Use Vitest for fast tests around pure logic and the small applications data layer. Unit tests should not start Astro or Playwright.

## High-value test layers

1. Test pure job helpers in `src/lib/jobs.ts` directly with `Job[]` fixtures. Today these are `sortByNewest`, `listDepartments`, `listDepartmentCounts`, `formatFilterOption`, and `formatPostedDate`. Any new helper, such as search, sorting options, filters, or pagination, gets its own tests.
2. Test the applications layer by validating `applicationSchema` directly and testing `createApplication()` against `createTestDatabase()`.

## Where tests live

Vitest runs `src/**/*.test.ts` and `db/**/*.test.ts` (see `vitest.config.ts`). Put a test beside the module it covers, such as `src/lib/jobs.test.ts`. Name tests that use a migrated database `*.db.test.ts`, such as `src/lib/applications.db.test.ts`. When a test proves an acceptance criterion, start its name with the criterion id in brackets, for example `it('[ac_…] lists each Department exactly once', …)`.

## Pure helper tests

Build small inline `Job[]` fixtures that describe the behavior under test. Do not load content collection files from helper tests unless the test is specifically about page integration. Assert stable ordering and edge cases such as empty arrays, duplicate departments, unknown filters, and invalid dates.

## Applications tests

Test `applicationSchema` without a database for validation failures and normalized input. Test `createApplication(db, input)` with an injected migrated in-memory libSQL database from `db/test-helpers.ts`.

## Boundaries

Do not start Astro, hit `/api/apply`, or run the built Node server from unit tests. Those behaviors belong in Playwright specs.

The one exception is `src/tooling.test.ts`. It checks installed toolchain versions and shells out to `npm run lint`, `npm run typecheck`, `npm run build`, and `npm audit`, so it is the slowest file in the suite and needs network access. Keep tests of application behavior out of that file.
