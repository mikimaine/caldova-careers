# Story 1.2: Contributors lint and typecheck with current, patched tooling

<!-- foundry-story: story_01a25776-4a06-7e45-9b62-c38310aafd7f -->

Depends on: 1.1

## Story

Contributors get the latest lint and type tooling, and the moderate minimatch advisories reported through eslint and typescript-eslint are gone.

## Acceptance Criteria

- Given package.json, when the Story merges, then eslint, typescript-eslint, eslint-plugin-astro, globals and @types/node are at their latest versions within their current major (at planning time: eslint 10.16.0, typescript-eslint 8.75.0, eslint-plugin-astro 3.2.3, globals 17.15.0, @types/node 26.6.11). <!-- ac_01a25776-4a07-76f8-99aa-2a7d2f957c97 -->
- Given the updated lockfile, when `npm audit` runs, then it reports no advisory against minimatch, eslint or any @typescript-eslint package. <!-- ac_01a25776-4a07-74f1-8329-32a35a7192aa -->
- Given the updated tooling, when `npm run lint` runs, then it passes with no new rule disabled; any source fix a new rule asks for is made in the code. <!-- ac_01a25776-4a07-79a3-a797-80a95e352b21 -->
- Given the updated @types/node, when `npm run typecheck` and `npm run build` run, then both pass. <!-- ac_01a25776-4a07-73a3-91cd-1ff5ae89e063 -->

## Notes

Covers: none

Current versions (npm outdated, 2026-12-08): eslint 10.14.0, typescript-eslint 8.72.1, eslint-plugin-astro 3.2.1, globals 17.14.0, @types/node 26.6.6. Lint config is `eslint.config.js`.

Depends on Story 1.1 only because both rewrite package-lock.json; start from its merged lockfile so the two do not conflict.

The minimatch advisory reaches the tree through @eslint/config-array and @typescript-eslint/typescript-estree; if the bumps do not clear it, run `npm audit fix` (never `--force`).

Do not touch `typescript` or `@typescript/native` (aliased packages) in this Story.

Verify: `npm ci && npm run lint && npm run typecheck && npm run build && npm audit`.
