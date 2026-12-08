import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const nodeModules = fileURLToPath(new URL('../node_modules/', import.meta.url));

// Read the manifest from node_modules directly: @axe-core/playwright does not
// export ./package.json.
function installedVersion(name: string): string {
    const path = `${nodeModules}${name}/package.json`;
    return (JSON.parse(readFileSync(path, 'utf8')) as { version: string }).version;
}

function atLeast(actual: string, minimum: string): boolean {
    const a = actual.split('.').map(Number);
    const m = minimum.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        if (a[i] !== m[i]) return a[i] > m[i];
    }
    return true;
}

test.describe('updated end-to-end tooling', () => {
    test('[ac_01a25776-4acb-706c-ac0c-b9ebb42570b5] runs on the updated Playwright and axe-core/playwright, and axe passes on a live page', async ({ page }) => {
        const playwright = installedVersion('@playwright/test');
        const axe = installedVersion('@axe-core/playwright');
        expect(atLeast(playwright, '1.65.2'), `@playwright/test@${playwright}`).toBe(true);
        expect(playwright.split('.')[0]).toBe('1');
        expect(atLeast(axe, '4.14.1'), `@axe-core/playwright@${axe}`).toBe(true);
        expect(axe.split('.')[0]).toBe('4');

        await page.goto('/');
        await expect(page.getByTestId('department-filter')).toBeVisible();
        const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa'])
            .analyze();
        expect(results.violations).toEqual([]);
    });
});
