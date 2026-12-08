# Story 1.3: All tests pass on the latest Vitest and Playwright

<!-- foundry-story: story_01a25776-4acb-7179-9415-dc4e8336456a -->

Depends on: 1.2

## Story

Contributors run the unit, end-to-end and accessibility tests on current test tooling, and the audit reports no remaining advisories.

## Acceptance Criteria

- Given package.json, when the Story merges, then vitest, @playwright/test and @axe-core/playwright are at their latest versions within their current major (at planning time: vitest 5.1.2, @playwright/test 1.65.2, @axe-core/playwright 4.14.1). <!-- ac_01a25776-4acb-7114-a86f-79c19534ee92 -->
- Given the updated vitest, when `npm run test:unit` runs, then every unit test passes. <!-- ac_01a25776-4acb-7f4f-bba6-833ae267980c -->
- Given the updated Playwright, when `npm run test:e2e:install` then `npm run test:e2e` run, then every spec in e2e-tests passes, including the axe accessibility checks. <!-- ac_01a25776-4acb-706c-ac0c-b9ebb42570b5 -->
- Given the full dependency tree, when `npm audit` runs, then it reports no vulnerabilities, or the pull request lists each one left with the reason it cannot be fixed without a major upgrade. <!-- ac_01a25776-4acb-7fcc-a0b8-7c037dab9f7c -->
- Given the updated packages, when the lint, typecheck and build checks run, then all three pass. <!-- ac_01a25776-4acb-7a23-a7f2-540bc391ac9b -->

## Notes

Covers: none

Current versions (npm outdated, 2026-12-08): vitest 5.1.0, @playwright/test 1.64.1, @axe-core/playwright 4.14.0. Config: `vitest.config.ts`, `playwright.config.ts`; specs in `e2e-tests/` (apply.spec.ts, home.spec.ts); unit tests in `src/lib/*.test.ts`.

Depends on Story 1.2 only because all three Stories rewrite package-lock.json.

This is the last Story of the epic, so it closes the audit: the critical cross-spawn advisory (Windows-only command injection) comes in transitively; clear it with `npm audit fix` (never `--force`). A remaining advisory that needs a major version bump is listed in the pull request rather than forced.

Verify: `npm ci && npm run lint && npm run typecheck && npm run build && npm run test:unit && npm run test:e2e:install && npm run test:e2e && npm audit`.
