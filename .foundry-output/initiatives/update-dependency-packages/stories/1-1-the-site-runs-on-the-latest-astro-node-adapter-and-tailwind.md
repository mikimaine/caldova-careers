# Story 1.1: The site runs on the latest Astro, Node adapter and Tailwind patches

<!-- foundry-story: story_01a25776-4945-7809-be61-5bb160c5cef6 -->

## Story

Visitors and applicants are served by the latest patch releases of the runtime packages, including the fix for the @astrojs/node image-endpoint advisory.

## Acceptance Criteria

- Given package.json, when the Story merges, then astro, @astrojs/node, tailwindcss and @tailwindcss/vite are at their latest versions within their current major (at planning time: astro 7.4.14, @astrojs/node 11.1.15, tailwindcss and @tailwindcss/vite 4.3.5). <!-- ac_01a25776-4945-782a-901b-64d9eea2d5cc -->
- Given the updated lockfile, when `npm audit --omit=dev` runs, then it reports no advisory against @astrojs/node and none against ws. <!-- ac_01a25776-4945-78d4-8265-5d990ae50f6f -->
- Given the updated packages, when the lint, typecheck and build checks run, then all three pass. <!-- ac_01a25776-4945-715f-b60f-f3554904eac8 -->
- Given the built site, when `npm run test:unit` runs, then every unit test passes. <!-- ac_01a25776-4945-79cd-82f7-7b2a98c11df7 -->
- Given the change, when the diff is reviewed, then only package.json and package-lock.json change, unless a release note requires a code change, which is then explained in the pull request. <!-- ac_01a25776-4945-7ba5-b3ec-852b3f206c05 -->

## Notes

Covers: none

Current versions (npm outdated, 2026-12-08): astro 7.4.12, @astrojs/node 11.1.9, tailwindcss 4.3.4, @tailwindcss/vite 4.3.4. All are within the caret ranges in package.json, so raise the ranges to the new versions and refresh package-lock.json with `npm install <pkg>@<version>`; do not use `npm update` across everything — the other packages belong to Stories 1.2 and 1.3.

`npm audit` flags @astrojs/node (moderate: image endpoint can read a case-variant sibling of the output directory) and the transitive `ws` (high: pong memory DoS). If `ws` is not fixed by the Astro bump, run `npm audit fix` (never `--force`) and keep the result limited to the lockfile.

Read the Astro and @astrojs/node changelogs between the old and new versions for anything touching `astro.config.mjs` or `src/pages`.

Verify: `npm ci && npm run lint && npm run typecheck && npm run build && npm run test:unit && npm audit --omit=dev`.
