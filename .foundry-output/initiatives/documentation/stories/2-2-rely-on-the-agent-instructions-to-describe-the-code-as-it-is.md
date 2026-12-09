# Story 2.2: Rely on the agent instructions to describe the code as it is

<!-- foundry-story: story_01a25b9c-4388-7989-94f8-f0d088cf198f -->

## Story

A coding agent or developer reading the guidance under .github/ gets conventions, commands and paths that match the current code, so the changes they make follow how the project really works.

## Acceptance Criteria

- Given .github/copilot-instructions.md, when its Architecture, Data layer, Scripts and Repository structure sections are compared with the code, then every command, path and module it names exists and behaves as described. <!-- ac_01a25b9c-4388-72e0-9243-6e8053badfa5 -->
- Given each file in .github/instructions/, when compared with the files its applyTo pattern targets, then the conventions it states match what that code does today (Astro pages and components, Drizzle schema and migrations, content collection schema, unit and Playwright tests, styles, UI). <!-- ac_01a25b9c-4388-76d6-a5e0-453efb0015b5 -->
- Given .github/skills/quality-checks/SKILL.md, when its commands are run, then each one exists in package.json and passes on the main branch. <!-- ac_01a25b9c-4388-7d63-97e2-a203ad2f9d40 -->
- Given .github/PULL_REQUEST_TEMPLATE.md, when compared with the checks the instructions require, then it asks for the same checks. <!-- ac_01a25b9c-4388-77d4-926a-dba7b3633cdf -->
- Given anything found stale, wrong or missing, when the Story is done, then it is fixed in those files, and the pull request description lists each change and anything checked that needed no change. <!-- ac_01a25b9c-4388-7484-a78f-5209fab027b1 -->

## Notes

Covers: none

Verify first, then edit only what is wrong or missing. Keep each instructions file's frontmatter (applyTo) valid.

Scope: .github/copilot-instructions.md, .github/instructions/*.md, .github/skills/quality-checks/SKILL.md, .github/PULL_REQUEST_TEMPLATE.md. Leave .github/bootstrap-issues/ alone: those are issue seeds, not docs. README and CONTRIBUTING belong to Story 2.1.

The dependency update epic (Update dependency packages) changed package versions, so check versions or APIs the instructions mention (Astro, Drizzle, Vitest, Playwright, ESLint) against package.json.

Verify with npm run lint, npm run typecheck and npm run test:unit.
