/**
 * Keeps the agent guidance under `.github/` honest: every command, path,
 * module, helper, test id, and convention it names is checked against the
 * code as it is today.
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, matchesGlob, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

interface PackageJson {
    scripts: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as PackageJson;
const dependencies = { ...pkg.dependencies, ...pkg.devDependencies };

const COPILOT = '.github/copilot-instructions.md';
const SKILL = '.github/skills/quality-checks/SKILL.md';
const PR_TEMPLATE = '.github/PULL_REQUEST_TEMPLATE.md';
const INSTRUCTIONS_DIR = '.github/instructions';
const instructionFiles = readdirSync(join(root, INSTRUCTIONS_DIR))
    .filter((file) => file.endsWith('.md'))
    .map((file) => `${INSTRUCTIONS_DIR}/${file}`);
const allDocs = [COPILOT, SKILL, PR_TEMPLATE, ...instructionFiles];

/** Paths created at run time (gitignored), named in docs but absent from a fresh checkout. */
const generatedPaths = new Set(['.data/', 'dist/']);

/** Framework and test-runner APIs the docs may name; anything else must be a project export. */
const frameworkApis = new Set([
    'getCollection',
    'getStaticPaths',
    'render',
    'toBeVisible',
    'toHaveURL',
    'toHaveText',
    'toHaveCount',
    'waitForTimeout',
    'test.step',
    'page.getByTestId',
    'AxeBuilder',
    'it',
]);

function read(path: string): string {
    return readFileSync(join(root, path), 'utf8');
}

/** Every project file, relative to the root, skipping dependencies and build output. */
function projectFiles(): string[] {
    const skip = new Set(['node_modules', '.git', 'dist', '.astro', '.data', 'test-results', 'playwright-report']);
    const files: string[] = [];
    const walk = (dir: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            if (skip.has(entry.name)) continue;
            const full = join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else files.push(relative(root, full).split('\\').join('/'));
        }
    };
    walk(root);
    return files;
}

const files = projectFiles();

function globMatches(pattern: string): string[] {
    const anchored = pattern.includes('/') ? pattern : `**/${pattern}`;
    return files.filter((file) => matchesGlob(file, anchored));
}

/** The body of a `## heading` section. */
function section(markdown: string, heading: string): string {
    const start = markdown.indexOf(`## ${heading}\n`);
    if (start === -1) throw new Error(`No "## ${heading}" section`);
    const rest = markdown.slice(start + heading.length + 4);
    const end = rest.search(/^## /m);
    return end === -1 ? rest : rest.slice(0, end);
}

/** The contents of every inline code span. */
function codeSpans(text: string): string[] {
    return [...text.matchAll(/`([^`\n]+)`/g)].map((match) => match[1]);
}

/** The frontmatter of a Markdown file, as key/value strings. */
function frontmatter(markdown: string): Record<string, string> | undefined {
    const match = markdown.match(/^---\n([\s\S]*?)\n---\n/);
    if (!match) return undefined;
    const fields: Record<string, string> = {};
    for (const line of match[1].split('\n')) {
        const field = line.match(/^(\w+):\s*'?(.*?)'?\s*$/);
        if (field) fields[field[1]] = field[2];
    }
    return fields;
}

function isModuleSpecifier(span: string): boolean {
    const name = span.startsWith('@') ? span.split('/').slice(0, 2).join('/') : span.split('/')[0];
    return span.startsWith('@') || name in dependencies;
}

/** Code spans that name a repository path (file, folder, or glob). */
function pathSpans(text: string): string[] {
    return codeSpans(text).filter(
        (span) =>
            !/\s/.test(span) &&
            !span.startsWith('/') &&
            !span.startsWith('file:') &&
            !span.startsWith('http') &&
            !span.startsWith('@') &&
            !span.includes('(') &&
            !isModuleSpecifier(span) &&
            (span.includes('/') || /\.(ts|mjs|js|astro|css|md|json|sql)$/.test(span)),
    );
}

/** Problems for every named path that does not exist (globs must match at least one file). */
function missingPaths(doc: string, text: string): string[] {
    const problems: string[] = [];
    for (const span of pathSpans(text)) {
        if (generatedPaths.has(span)) continue;
        if (span.includes('*')) {
            // Globs quoted from vitest.config.ts describe the config, not files that must exist.
            if (globMatches(span).length === 0 && !read('vitest.config.ts').includes(`'${span}'`)) problems.push(`${doc}: glob ${span} matches nothing`);
            continue;
        }
        const candidates = [span, `${INSTRUCTIONS_DIR}/${span}`];
        if (!candidates.some((candidate) => existsSync(join(root, candidate)))) {
            problems.push(`${doc}: ${span} does not exist`);
        }
    }
    return problems;
}

/** `npm run <script>` names in a text. */
function npmScripts(text: string): string[] {
    return [...text.matchAll(/npm run ([\w:-]+)/g)].map((match) => match[1]);
}

/** Every name exported from the project's own TypeScript modules. */
function projectExports(): Set<string> {
    const names = new Set<string>();
    for (const file of files.filter((f) => /^(src|db)\/.*\.ts$/.test(f) && !f.endsWith('.test.ts'))) {
        for (const match of read(file).matchAll(/export (?:async )?(?:function|const|interface|type) (\w+)/g)) {
            names.add(match[1]);
        }
    }
    return names;
}

/** Every `data-testid` value rendered by the app. */
function renderedTestIds(): Set<string> {
    const ids = new Set<string>();
    for (const file of files.filter((f) => f.startsWith('src/') && f.endsWith('.astro'))) {
        for (const match of read(file).matchAll(/data-testid="([^"]+)"/g)) ids.add(match[1]);
    }
    return ids;
}

/** Keys of the `jobs` collection schema in `src/content.config.ts`. */
function collectionSchemaKeys(): string[] {
    const body = read('src/content.config.ts').split('z.object({')[1].split('}),')[0];
    return [...body.matchAll(/^\s+(\w+):\s*z\./gm)].map((match) => match[1]);
}

/** The code spans listed after "frontmatter for", up to the end of that clause. */
function frontmatterFields(text: string): string[] {
    const after = text.split('frontmatter for')[1] ?? '';
    return codeSpans(after.split(/;|\.\s/)[0]);
}

function sentenceContaining(text: string, needle: string): string {
    const sentence = text.split(/(?<=\.)\s+/).find((s) => s.includes(needle));
    if (!sentence) throw new Error(`No sentence containing "${needle}"`);
    return sentence;
}

/** The commands in the quality-checks skill's Quick reference table (its second column). */
function skillCommands(): string[] {
    return section(read(SKILL), 'Quick reference')
        .split('\n')
        .filter((line) => line.startsWith('|'))
        .map((line) => line.split('|')[2]?.trim() ?? '')
        .flatMap(codeSpans)
        .filter((span) => span.startsWith('npm run '));
}

function majorOf(range: string | undefined): string | undefined {
    return range?.match(/(\d+)\./)?.[1];
}

describe('copilot-instructions.md', () => {
    const doc = read(COPILOT);

    it('[ac_01a25b9c-4388-72e0-9243-6e8053badfa5] every path named in Architecture, Data layer, and Repository structure exists', () => {
        const problems = ['Architecture overview', 'Data layer', 'Repository structure'].flatMap((heading) =>
            missingPaths(`${COPILOT} ${heading}`, section(doc, heading)),
        );
        expect(problems).toEqual([]);
        // Spot-check that path extraction found the structure entries.
        expect(pathSpans(section(doc, 'Repository structure')).length).toBeGreaterThan(10);
    });

    it('[ac_01a25b9c-4388-72e0-9243-6e8053badfa5] every module it names is a declared dependency', () => {
        const modules = ['Architecture overview', 'Data layer'].flatMap((heading) =>
            codeSpans(section(doc, heading)).filter(isModuleSpecifier),
        );
        expect(modules).toEqual(expect.arrayContaining(['@astrojs/node', '@tailwindcss/vite']));
        for (const specifier of modules) {
            const name = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];
            expect(dependencies[name], specifier).toBeDefined();
        }
    });

    it('[ac_01a25b9c-4388-72e0-9243-6e8053badfa5] the architecture matches astro.config.mjs, the pages, and package.json', () => {
        expect(doc).toContain('Astro 7');
        expect(majorOf(dependencies.astro)).toBe('7');
        expect(doc).toContain('Tailwind CSS v4');
        expect(majorOf(dependencies.tailwindcss)).toBe('4');

        const config = read('astro.config.mjs');
        expect(config).toContain("output: 'static'");
        expect(config).toMatch(/adapter: node\(/);
        expect(config).toContain('tailwindcss()');
        expect(read('src/styles/global.css')).toMatch(/^@import "tailwindcss";/);

        // `src/pages/api/apply.ts` is the only on-demand route.
        const onDemand = files.filter(
            (file) => file.startsWith('src/pages/') && /export const prerender = false/.test(read(file)),
        );
        expect(onDemand).toEqual(['src/pages/api/apply.ts']);
    });

    it('[ac_01a25b9c-4388-72e0-9243-6e8053badfa5] the Data layer frontmatter fields, zod import, and applications table match the code', () => {
        const dataLayer = section(doc, 'Data layer');
        expect(frontmatterFields(dataLayer).sort()).toEqual(collectionSchemaKeys().sort());
        expect(read('src/content.config.ts')).toContain("import { z } from 'astro/zod';");

        const schema = read('db/schema.ts');
        expect(schema.match(/sqliteTable\(/g)).toHaveLength(1);
        expect(schema).toContain("sqliteTable('applications'");
        expect(schema).toMatch(/jobId: text\('job_id'\)\.notNull\(\)/);
        expect(schema).not.toContain('.references(');
        expect(read('db/test-helpers.ts')).toMatch(/export async function createTestDatabase\(/);
        expect(read('src/lib/applications.ts')).toMatch(/export const applicationSchema = z\.object/);
    });

    it('[ac_01a25b9c-4388-72e0-9243-6e8053badfa5] every script in Scripts exists and runs what it says', () => {
        const scriptsSection = section(doc, 'Scripts');
        const documented = npmScripts(scriptsSection);
        for (const name of documented) expect(pkg.scripts[name], name).toBeDefined();

        // Every script a contributor runs is documented (pre-hooks and the `astro` passthrough aside).
        const runnable = Object.keys(pkg.scripts).filter(
            (name) => !['predev', 'prebuild', 'astro'].includes(name),
        );
        expect([...new Set(documented)].sort()).toEqual(runnable.sort());

        expect(pkg.scripts.dev).toBe('astro dev');
        expect(pkg.scripts.predev).toBe('npm run db:setup');
        expect(pkg.scripts.build).toBe('astro build');
        expect(pkg.scripts.prebuild).toBe('npm run db:setup');
        expect(pkg.scripts.preview).toBe('astro preview');
        expect(pkg.scripts.start).toBe('node ./dist/server/entry.mjs');
        expect(scriptsSection).toContain('`node ./dist/server/entry.mjs`');
        expect(pkg.scripts['db:generate']).toBe('drizzle-kit generate');
        expect(pkg.scripts['db:migrate']).toBe('tsx db/migrate.ts');
        expect(scriptsSection).toContain('`tsx db/migrate.ts`');
        // "migrate only; there is no seed step"
        expect(pkg.scripts['db:setup']).toBe('npm run db:migrate');
        expect(Object.keys(pkg.scripts).some((name) => name.includes('seed'))).toBe(false);
        expect(pkg.scripts['test:unit']).toBe('vitest run');
        expect(pkg.scripts['test:e2e']).toBe('playwright test');
        expect(pkg.scripts['test:e2e:install']).toBe('playwright install chromium');
        expect(pkg.scripts.lint).toBe('eslint .');
        expect(pkg.scripts.typecheck).toBe('astro check');
        expect(Object.keys(pkg.scripts).filter((name) => name.includes('typecheck'))).toEqual(['typecheck']);

        // test:unit globs and the Playwright server match what the section says.
        const vitestConfig = read('vitest.config.ts');
        expect(vitestConfig).toContain("'src/**/*.test.ts'");
        expect(vitestConfig).toContain("'db/**/*.test.ts'");
        expect(read('playwright.config.ts')).toContain("command: 'npm run build && npm run start'");
    });

    it('[ac_01a25b9c-4388-72e0-9243-6e8053badfa5] the components it lists are exactly the files in src/components', () => {
        const line = section(doc, 'Repository structure')
            .split('\n')
            .find((l) => l.startsWith('- `src/components/`'));
        const named = codeSpans(line ?? '').slice(1);
        const actual = files
            .filter((file) => file.startsWith('src/components/'))
            .map((file) => file.replace('src/components/', '').replace('.astro', ''));
        expect(named.sort()).toEqual(actual.sort());
    });
});

describe('.github/instructions', () => {
    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] [ac_01a25b9c-4388-7484-a78f-5209fab027b1] every file has valid description and applyTo frontmatter whose patterns match project files', () => {
        expect(instructionFiles.length).toBeGreaterThanOrEqual(7);
        for (const doc of instructionFiles) {
            const fields = frontmatter(read(doc));
            expect(fields, `${doc} has no frontmatter`).toBeDefined();
            expect(fields?.description, `${doc} description`).toBeTruthy();
            expect(fields?.applyTo, `${doc} applyTo`).toBeTruthy();
            // Split on commas outside `{a,b}` brace groups.
            for (const pattern of (fields?.applyTo ?? '').split(/,(?![^{]*})/)) {
                expect(globMatches(pattern.trim()).length, `${doc}: ${pattern} matches no file`).toBeGreaterThan(0);
            }
        }
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] [ac_01a25b9c-4388-72e0-9243-6e8053badfa5] every path and npm script they name exists', () => {
        const problems = instructionFiles.flatMap((doc) => missingPaths(doc, read(doc)));
        expect(problems).toEqual([]);
        for (const doc of allDocs) {
            for (const name of npmScripts(read(doc))) expect(pkg.scripts[name], `${doc}: npm run ${name}`).toBeDefined();
        }
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] every function they name is a project export or a framework API', () => {
        const exports = projectExports();
        const unknown: string[] = [];
        for (const doc of [COPILOT, ...instructionFiles]) {
            for (const span of codeSpans(read(doc))) {
                const name = span.match(/^(?:new )?([A-Za-z.]+)\(/)?.[1];
                if (!name || frameworkApis.has(name)) continue;
                if (!exports.has(name)) unknown.push(`${doc}: ${span}`);
            }
        }
        expect(unknown).toEqual([]);
        for (const helper of ['sortByNewest', 'listDepartments', 'listDepartmentCounts', 'formatFilterOption', 'formatPostedDate']) {
            expect(exports.has(helper), helper).toBe(true);
            expect(read(`${INSTRUCTIONS_DIR}/unit-tests.instructions.md`)).toContain(`\`${helper}\``);
        }
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] [ac_01a25b9c-4388-7484-a78f-5209fab027b1] every data-testid they name as in use is rendered by the app', () => {
        const rendered = renderedTestIds();
        const claimed = [
            ...codeSpans(section(read(`${INSTRUCTIONS_DIR}/astro.instructions.md`), 'Testability')),
            ...codeSpans(sentenceContaining(read(`${INSTRUCTIONS_DIR}/ui.instructions.md`), 'in use today')),
            ...codeSpans(sentenceContaining(read(`${INSTRUCTIONS_DIR}/playwright.instructions.md`), 'getByTestId')),
        ].filter((span) => /^[a-z]+(-[a-z]+)+$/.test(span) && span !== 'data-testid');
        expect(claimed.length).toBeGreaterThan(10);
        expect(claimed.filter((id) => !rendered.has(id))).toEqual([]);
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] Astro conventions match the pages and components', () => {
        const slugPage = read('src/pages/roles/[slug].astro');
        expect(slugPage).toContain('export const prerender = true;');
        expect(slugPage).toContain('getStaticPaths');
        expect(slugPage).toContain('params: { slug: entry.id }');
        expect(slugPage).toContain('props: { entry }');
        expect(slugPage).toContain('const { Content } = await render(entry);');

        const index = read('src/pages/index.astro');
        expect(index).toContain("getCollection('jobs')");
        expect(index).toContain('entries.map((entry) => ({ slug: entry.id, ...entry.data }))');
        expect(index).toContain('<script is:inline>');
        expect(index).toContain(".get('department')");
        expect(read('src/components/RoleCard.astro')).toContain('data-department={job.department}');
        expect(read('src/components/RoleCard.astro')).toMatch(/job: Job;/);
        expect(read('src/pages/404.astro')).toContain('Back to open roles');
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] content collection conventions match the schema and the Job type', () => {
        const doc = read(`${INSTRUCTIONS_DIR}/content.instructions.md`);
        expect(frontmatterFields(doc).sort()).toEqual(collectionSchemaKeys().sort());

        const config = read('src/content.config.ts');
        expect(config).toContain("glob({ pattern: '**/*.md', base: './src/content/jobs' })");
        expect(config).toContain("z.enum(['Full-time', 'Part-time', 'Contract'])");
        expect(config).toContain('remote: z.boolean().default(false)');
        expect(config).toContain('department: z.string().trim()');

        const jobType = read('src/types/job.ts');
        for (const key of collectionSchemaKeys()) expect(jobType, key).toMatch(new RegExp(`\\b${key}: `));
        expect(jobType).toContain("'Full-time' | 'Part-time' | 'Contract'");
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] Drizzle conventions match the schema, migrations, and clients', () => {
        const schema = read('db/schema.ts');
        expect(schema).toMatch(/name: text\('name'\)\.notNull\(\)/);
        expect(schema).toMatch(/email: text\('email'\)\.notNull\(\)/);
        expect(schema).toMatch(/note: text\('note'\),/);
        expect(schema).toMatch(/links: text\('links'\),/);
        expect(schema).toContain("submittedAt: text('submitted_at')");
        expect(existsSync(join(root, 'db/migrations/meta/_journal.json'))).toBe(true);
        expect(read('db/migrate.ts')).toContain("join(here, 'migrations')");
        expect(read('db/test-helpers.ts')).toContain("createClient({ url: ':memory:' })");

        const db = read('src/lib/db.ts');
        expect(db).toContain("'file:./.data/careers.db'");
        expect(db).toContain('process.env.DATABASE_URL');
        expect(db).toMatch(/export function createDatabase\(url/);
        expect(db).toMatch(/export function getDatabase\(\)/);
        expect(read('drizzle.config.ts')).toContain("'file:./.data/careers.db'");
        expect(read('src/lib/applications.ts')).toMatch(/export async function createApplication\(db: Database, input/);
        expect(files.some((file) => /seed/i.test(file) && !file.startsWith('.github/'))).toBe(false);
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] unit and Playwright test conventions match the specs and configs', () => {
        const unitTests = files.filter((file) => file.endsWith('.test.ts'));
        expect(unitTests).toEqual(expect.arrayContaining(['src/lib/jobs.test.ts', 'src/lib/applications.db.test.ts']));
        expect(read('src/lib/applications.db.test.ts')).toContain('createTestDatabase()');
        const tooling = read('src/tooling.test.ts');
        for (const command of ["'lint', 'typecheck', 'build'", "['audit', '--json']"]) expect(tooling).toContain(command);

        const playwright = read('playwright.config.ts');
        expect(playwright).toContain("testDir: './e2e-tests'");
        expect(playwright).toContain('process.env.PLAYWRIGHT_PORT ?? 4321');
        expect(playwright).toContain("DATABASE_URL: 'file:./.data/e2e.db'");
        expect(playwright).toContain("HOST: '0.0.0.0'");
        expect(playwright).toContain('PORT: String(PORT)');

        const specs = files.filter((file) => file.startsWith('e2e-tests/') && file.endsWith('.spec.ts'));
        expect(specs.length).toBeGreaterThan(0);
        const specSource = specs.map(read).join('\n');
        expect(specSource).not.toContain('waitForTimeout');
        expect(specSource).toContain('test.step(');
        expect(specSource).toContain(".withTags(['wcag2a', 'wcag2aa'])");
        expect(specSource).toContain('toHaveURL(/\\/thanks');
    });

    it('[ac_01a25b9c-4388-76d6-a5e0-453efb0015b5] style conventions match global.css and the markup', () => {
        const css = read('src/styles/global.css');
        expect(css).toMatch(/^@import "tailwindcss";/);
        expect(css).toContain('--color-blue-900: #16234b;');
        expect(css).toContain('--color-blue-600: #2e6cfc;');
        expect(css).toContain('--color-blue-50: #f4f7fc;');
        expect(files.filter((file) => /^tailwind\.config\./.test(file))).toEqual([]);
        const markup = files.filter((file) => file.endsWith('.astro')).map(read).join('\n');
        expect(markup).not.toContain('text-slate-500');
    });
});

describe('quality-checks skill', () => {
    const skill = read(SKILL);
    const commands = skillCommands();

    it('[ac_01a25b9c-4388-7d63-97e2-a203ad2f9d40] its commands are lint, typecheck, and test:unit, each defined in package.json', () => {
        expect(commands).toEqual(['npm run lint', 'npm run typecheck', 'npm run test:unit']);
        for (const command of commands) expect(pkg.scripts[command.replace('npm run ', '')], command).toBeDefined();
        expect(skill).not.toMatch(/npm run test:e2e/);
    });

    it('[ac_01a25b9c-4388-7d63-97e2-a203ad2f9d40] npm run lint and npm run typecheck pass (test:unit is the suite running this test)', () => {
        for (const script of ['lint', 'typecheck']) {
            const result = spawnSync('npm', ['run', script], { cwd: root, encoding: 'utf8', timeout: 240_000 });
            expect(result.status, `${script}\n${result.stdout}${result.stderr}`).toBe(0);
        }
    }, 480_000);
});

describe('pull request template', () => {
    const template = read(PR_TEMPLATE);
    const validation = section(template, 'Validation');
    const [routine, endToEnd] = validation.split(/^End-to-end/m);

    it('[ac_01a25b9c-4388-77d4-926a-dba7b3633cdf] asks for the same routine checks as the quality-checks skill and lists e2e separately', () => {
        const required = [...routine.matchAll(/- \[ \] `([^`]+)`/g)].map((match) => match[1]);
        expect(required).toEqual(skillCommands());
        expect(endToEnd).toBeDefined();
        expect([...endToEnd.matchAll(/- \[ \] `([^`]+)`/g)].map((match) => match[1])).toEqual(['npm run test:e2e']);
        // "CI runs it on every PR" holds.
        const workflow = read('.github/workflows/run-tests.yml');
        expect(workflow).toMatch(/on:\n\s+pull_request:/);
        expect(workflow).toContain('npm run test:e2e');
        // The instructions keep E2E out of the routine too.
        expect(read(COPILOT)).toContain('General requests to run tests and linters must not add E2E tests to this routine.');
    });
});

describe('fixes to stale guidance', () => {
    it('[ac_01a25b9c-4388-7484-a78f-5209fab027b1] stale claims are gone and the facts that replace them hold', () => {
        const copilot = read(COPILOT);
        // TypeScript under src/ and db/ is indented with 4 spaces, not 2.
        expect(copilot).not.toContain('consistent 2-space indentation');
        for (const file of ['src/lib/jobs.ts', 'src/lib/applications.ts', 'db/schema.ts']) {
            const firstIndented = read(file).split('\n').find((line) => /^ +\S/.test(line) && !/^ \*/.test(line));
            expect(firstIndented?.match(/^ +/)?.[0], file).toBe('    ');
        }
        expect(copilot).toContain('`src/styles/global.css`');
        expect(copilot).toContain('`src/tooling.test.ts`');

        const unit = read(`${INSTRUCTIONS_DIR}/unit-tests.instructions.md`);
        expect(unit).not.toContain('Exercise 2');

        const rendered = renderedTestIds();
        for (const future of ['role-search', 'role-sort', 'pagination-next', 'role-detail']) {
            expect(rendered.has(future), future).toBe(false);
        }
        expect(read(`${INSTRUCTIONS_DIR}/ui.instructions.md`)).not.toMatch(/`role-detail`/);
        expect(section(read(`${INSTRUCTIONS_DIR}/astro.instructions.md`), 'Testability')).not.toMatch(/role-search|role-sort/);

        expect(frontmatter(read(`${INSTRUCTIONS_DIR}/ui.instructions.md`))?.applyTo).toBeTruthy();
        expect(frontmatter(read(`${INSTRUCTIONS_DIR}/content.instructions.md`))?.applyTo).toContain('src/content/jobs/*.md');

        const skill = read(SKILL);
        expect(skill).toContain('`src/tooling.test.ts`');

        const template = read(PR_TEMPLATE);
        expect(section(template, 'Validation').split(/^End-to-end/m)[0]).not.toContain('test:e2e');
    });
});
