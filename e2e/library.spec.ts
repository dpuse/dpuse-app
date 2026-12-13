// ── External Dependencies & Registrations
import { expect, type Locator, test } from '@playwright/test';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

test.describe('Library', () => {
    // A short window, so the arrow keys soon reach a result the list must scroll into view.
    test.use({ viewport: { width: 1400, height: 380 } });

    // A browser reports a pointer move when the list scrolls under a pointer at rest. Only a real browser does, so a
    // unit test cannot show that the selection survives it.
    test('keeps the selection of the arrow keys, in view, as the results scroll under a pointer at rest', async ({ page }) => {
        await page.goto('/?lState=1&lQuery=data');
        const results = page.locator('[data-region="LibrarySearchResult"]');
        await expect(results.nth(6)).toBeAttached(); // Enough results to scroll through.

        await page.locator('[data-region="LibrarySearchInput"] input').focus();
        await results.nth(1).hover();
        await expect(results.nth(1)).toHaveAttribute('aria-selected', 'true');

        for (let index = 2; index <= 6; index++) {
            await page.keyboard.press('ArrowDown');
            await expectSelectedInView(results.nth(index));
        }
    });

    test.describe('with previews', () => {
        // Taller, because a result with its preview must fit in the list whole to count as in view.
        test.use({ viewport: { width: 1400, height: 600 } });

        // Only a real browser scrolls, so a unit test cannot show that the arrow keys bring the selected result into
        // view, not another one. The query grows after previews are on, because results that change place as it grows
        // are the ones Vue lists out of order.
        test('keeps the selection of the arrow keys in view while previews are shown', async ({ page }) => {
            await page.goto('/?lState=1');
            await page.locator('[data-region="LibrarySearchToggle"]').click();
            const field = page.locator('[data-region="LibrarySearchInput"] input');
            const results = page.locator('[data-region="LibrarySearchResult"]');
            await field.pressSequentially('dat');
            await page.locator('[data-region="LibrarySearchPreviewToggle"]').click();
            await expect(results.locator('[data-region="LibrarySearchPreview"]').first()).toBeVisible();
            await field.pressSequentially('a');
            await expect(results.nth(6)).toBeAttached(); // Enough results to scroll through.
            await expect(results.locator('[data-region="LibrarySearchPreview"]').first()).toBeVisible();

            for (let index = 1; index <= 6; index++) {
                await page.keyboard.press('ArrowDown');
                await expectSelectedInView(results.nth(index));
            }
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Waits out the scroll and any pointer move the browser reports after it, then checks the selection has not moved.
async function expectSelectedInView(result: Locator): Promise<void> {
    await expect(result).toHaveAttribute('aria-selected', 'true');
    await expect(result).toBeInViewport({ ratio: 1 });
    // eslint-disable-next-line playwright/no-wait-for-timeout -- The browser reports the pointer move a moment after the scroll, and nothing on the page says when.
    await result.page().waitForTimeout(300);
    await expect(result).toHaveAttribute('aria-selected', 'true');
}
