import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(new URL('../package.json', import.meta.url));

interface PackageJson {
    version: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
}

const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as PackageJson;

function installedVersion(name: string): string {
    return (require(`${name}/package.json`) as PackageJson).version;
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
