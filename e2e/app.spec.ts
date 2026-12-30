// ── External Dependencies & Registrations
import { expect, test } from '@playwright/test';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

test.describe('App', () => {
    test('opens on the studio home with no errors', async ({ page }) => {
        const errorMessages: string[] = [];
        page.on('console', (message) => {
            if (message.type() === 'error') errorMessages.push(message.text());
        });
        page.on('pageerror', (error) => {
            errorMessages.push(error.message);
        });

        await page.goto('/');

        await expect(page.locator('[data-region="StudioPane"]')).toBeVisible();
        await expect(page.getByRole('heading', { level: 1, name: 'Studio' })).toBeVisible();
        await expect(page.locator('[data-region="ErrorNotice"], [data-region="ErrorDialog"]')).toHaveCount(0);
        expect(errorMessages).toEqual([]);
    });

    test('opens a workflow step from its card on the studio home', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('link', { name: 'Step 1: Establish Data Views' }).click();

        await expect(page).toHaveURL(/\/dataViews/);
        await expect(page.getByRole('heading', { level: 1, name: 'Establish Data Views' })).toBeVisible();
    });

    test('keeps the Workspace menu open, and on top, while its settings change', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: /^Workspace/u }).click();
        const menu = page.locator('dialog', { has: page.locator('[data-region="RegionExample"]') });

        await menu.getByRole('button', { name: 'Dark' }).click();
        await menu.getByLabel('Language').selectOption('en');
        await expect(menu.getByLabel('Region')).toHaveValue('auto');
        await expect(menu.locator('[data-region="RegionExample"]')).toContainText('31/12/2026');

        // A click only lands while nothing covers the menu, which a full screen page did in Safari.
        await menu.getByRole('button', { name: 'Expand' }).click();
        await menu.getByRole('button', { name: 'Collapse' }).click();
        await expect(menu.getByRole('button', { name: 'Expand' })).toBeVisible();

        await menu.getByRole('button', { name: 'Manage your data' }).click();
        await expect(menu).toBeHidden();
    });
});
