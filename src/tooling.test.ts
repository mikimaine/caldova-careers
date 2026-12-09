import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const root = fileURLToPath(new URL('..', import.meta.url));

interface PackageJson {
    version: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
}

const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as PackageJson;

function installedVersion(name: string): string {
    // Read the manifest from node_modules directly: some packages (such as
    // @axe-core/playwright) do not export ./package.json.
    return (
        JSON.parse(readFileSync(`${root}node_modules/${name}/package.json`, 'utf8')) as PackageJson
    ).version;
}

function atLeast(actual: string, minimum: string): boolean {
    const a = actual.split('.').map(Number);
    const m = minimum.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        if (a[i] !== m[i]) return a[i] > m[i];
    }
    return true;
}

function run(command: string, args: string[]) {
    return spawnSync(command, args, { cwd: root, encoding: 'utf8', timeout: 170_000 });
}

// Latest versions within their current major at planning time (2026-12-08).
const targets: Record<string, string> = {
    eslint: '10.16.0',
    'typescript-eslint': '8.75.0',
    'eslint-plugin-astro': '3.2.3',
    globals: '17.15.0',
    '@types/node': '26.6.11',
};

describe('contributor lint and type tooling', () => {
    it('[ac_01a25776-4a07-76f8-99aa-2a7d2f957c97] declares and installs eslint, typescript-eslint, eslint-plugin-astro, globals and @types/node at their latest version in the current major', () => {
        for (const [name, target] of Object.entries(targets)) {
            const major = target.split('.')[0];
            expect(pkg.devDependencies?.[name], name).toBe(`^${target}`);
            const installed = installedVersion(name);
            expect(installed.split('.')[0], name).toBe(major);
            expect(atLeast(installed, target), `${name}@${installed} >= ${target}`).toBe(true);
        }
        // typescript and @typescript/native stay out of this Story.
        expect(pkg.dependencies?.typescript).toBe('npm:@typescript/typescript6@^6.0.2');
        expect(pkg.devDependencies?.['@typescript/native']).toBe('npm:typescript@^7.0.2');
    });

    it('[ac_01a25776-4a07-74f1-8329-32a35a7192aa] npm audit reports no advisory against minimatch, eslint or any @typescript-eslint package', () => {
        const result = run('npm', ['audit', '--json']);
        const report = JSON.parse(result.stdout) as {
            vulnerabilities?: Record<string, unknown>;
            error?: unknown;
        };
        expect(report.error, 'npm audit could not run').toBeUndefined();
        expect(report.vulnerabilities).toBeDefined();
        const flagged = Object.keys(report.vulnerabilities ?? {}).filter(
            (name) =>
                name === 'minimatch' ||
                name === 'eslint' ||
                name.startsWith('@eslint/') ||
                name === 'typescript-eslint' ||
                name.startsWith('@typescript-eslint/'),
        );
        expect(flagged).toEqual([]);
    }, 180_000);

    it('[ac_01a25776-4a07-79a3-a797-80a95e352b21] lints the whole project with no errors or warnings and no rule turned off', async () => {
        const eslint = new ESLint({ cwd: root });
        const results = await eslint.lintFiles(['.']);
        const problems = results.flatMap((r) =>
            r.messages.map((m) => `${r.filePath}:${m.line} ${m.ruleId ?? ''} ${m.message}`),
        );
        expect(problems).toEqual([]);

        const config = readFileSync(`${root}eslint.config.js`, 'utf8');
        expect(config).not.toMatch(/["']off["']|:\s*0\b/);
    }, 120_000);

    it('[ac_01a25776-4a07-73a3-91cd-1ff5ae89e063] typecheck and build pass with the updated @types/node', () => {
        expect(atLeast(installedVersion('@types/node'), targets['@types/node'])).toBe(true);

        const typecheck = run('npm', ['run', 'typecheck']);
        expect(typecheck.status, typecheck.stdout + typecheck.stderr).toBe(0);

        const build = run('npm', ['run', 'build']);
        expect(build.status, build.stdout + build.stderr).toBe(0);
    }, 360_000);
});

// Latest test tooling within the current major at planning time (2026-12-08).
const testTargets: Record<string, string> = {
    vitest: '5.1.2',
    '@playwright/test': '1.65.2',
    '@axe-core/playwright': '4.14.1',
};

describe('contributor test tooling', () => {
    it('[ac_01a25776-4acb-7114-a86f-79c19534ee92] declares and installs vitest, @playwright/test and @axe-core/playwright at their latest version in the current major', () => {
        for (const [name, target] of Object.entries(testTargets)) {
            const major = target.split('.')[0];
            expect(pkg.devDependencies?.[name], name).toBe(`^${target}`);
            const installed = installedVersion(name);
            expect(installed.split('.')[0], name).toBe(major);
            expect(atLeast(installed, target), `${name}@${installed} >= ${target}`).toBe(true);
        }
    });

    it('[ac_01a25776-4acb-7f4f-bba6-833ae267980c] the unit suite runs on the updated vitest', () => {
        // This test runs inside `npm run test:unit`; the vitest executing it is the installed one.
        const running = installedVersion('vitest');
        expect(atLeast(running, testTargets.vitest), `vitest@${running}`).toBe(true);
        expect(running.split('.')[0]).toBe('5');
    });

    it('[ac_01a25776-4acb-7fcc-a0b8-7c037dab9f7c] npm audit reports no vulnerabilities in the full dependency tree', () => {
        const result = run('npm', ['audit', '--json']);
        const report = JSON.parse(result.stdout) as {
            vulnerabilities?: Record<string, unknown>;
            metadata?: { vulnerabilities?: { total?: number } };
            error?: unknown;
        };
        expect(report.error, 'npm audit could not run').toBeUndefined();
        expect(Object.keys(report.vulnerabilities ?? {})).toEqual([]);
        expect(report.metadata?.vulnerabilities?.total).toBe(0);
        expect(result.status).toBe(0);
    }, 180_000);

    it('[ac_01a25776-4acb-7a23-a7f2-540bc391ac9b] lint, typecheck and build pass with the updated test tooling', () => {
        for (const script of ['lint', 'typecheck', 'build']) {
            const result = run('npm', ['run', script]);
            expect(result.status, `${script}\n${result.stdout}${result.stderr}`).toBe(0);
        }
    }, 540_000);
});
