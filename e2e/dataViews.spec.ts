// ── External Dependencies & Registrations
import { expect, type Locator, type Page, test } from '@playwright/test';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Each test starts in a fresh browser context, so the guest store is empty and the data view added here is the only one.
test.describe('Data views', () => {
    test('adds a data view once its connection is chosen, then deletes it', async ({ page }) => {
        // TODO: The page sometimes never loads, so the test fails at random. Firefox gets a module from the Vite dev
        // server cut short (NS_ERROR_NET_PARTIAL_TRANSFER, https://github.com/vitejs/vite/issues/7059). WebKit opens the
        // configuration WebSocket but never receives the first module list from 'api.dpuse.app'. Remove the skip once
        // both are fixed.
        // eslint-disable-next-line playwright/no-skipped-test -- Skipped on purpose until the page loads reliably.
        test.skip(true, 'Suspended: the page fails to load at random (Vite module downloads cut short in Firefox, configuration WebSocket silent in WebKit).');

        await page.goto('/dataViews/list'); // The list is empty, so its placeholder has the 'Data View' button and there is no pill.
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();

        // Nothing is saved until a connection is committed.
        await expect(page).toHaveURL(/\/dataViews\/new\/connections/);
        await expect(page.getByRole('heading', { level: 1, name: 'New Data View' })).toBeVisible();

        await page.getByRole('button', { name: 'DPUse Application Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();

        await expect(page).toHaveURL(/\/dataViews\/(?!new\/)[^/]+\/items/);
        const dataViewId = /\/dataViews\/([^/]+)\/items/.exec(page.url())?.[1];
        expect(dataViewId).toBeDefined();

        await page.goto(`/dataViews/list/${dataViewId ?? ''}`);
        await page.getByRole('button', { name: 'Delete Data View' }).click();
        await page.getByRole('alertdialog', { name: 'Delete Data View' }).getByRole('button', { name: 'Delete', exact: true }).click();

        await expect(page).toHaveURL(/\/dataViews\/list(\?|$)/);
        await expect(page.locator('[data-region="ConfigCard"]')).toHaveCount(0);
        await expect(page.getByText('“Untitled Data View” deleted.')).toBeFocused();
    });

    test('stores nothing until Save, and asks before leaving unsaved changes', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the test above says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list'); // The list is empty, so its placeholder has the 'Data View' button and there is no pill.
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await expect(page).toHaveURL(/\/dataViews\/new\/connections/);
        const pill = page.locator('[data-region="DataViewPill"]');
        await expect(pill.getByRole('button', { name: 'Discard' })).toBeDisabled();

        await page.getByRole('button', { name: 'DPUse Application Emulator', exact: true }).click();
        await expect(pill.getByRole('button', { name: 'Discard' })).toBeEnabled();
        await expect(pill.getByRole('button', { name: 'Save' })).toBeDisabled(); // A connection alone is not a whole data view.

        await page.locator('[data-region="TaskLayoutViews"]').getByRole('link', { name: 'List' }).click(); // A task leaves through a view beside the tasks.
        const question = page.getByRole('alertdialog', { name: 'Discard Changes?' });
        await question.getByRole('button', { name: 'Stay' }).click();
        await expect(page).toHaveURL(/\/dataViews\/new\/connections/);

        await page.locator('[data-region="TaskLayoutViews"]').getByRole('link', { name: 'List' }).click(); // A task leaves through a view beside the tasks.
        await question.getByRole('button', { name: 'Discard' }).click();
        await expect(page).toHaveURL(/\/dataViews\/list(\?|$)/);
        await expect(page.locator('[data-region="ConfigCard"]')).toHaveCount(0);
    });

    test('opens a data view selected in the list at any task it has reached', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse Application Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await page.getByRole('button', { name: 'Table: People' }).click();
        await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Save' }).click();
        await expect(page).toHaveURL(/\/dataViews\/(?!new\/)[^/]+\/items/); // Saved, so it has its own id.
        const dataViewId = /\/dataViews\/([^/]+)\/items/.exec(page.url())?.[1] ?? '';

        await page.goto(`/dataViews/list/${dataViewId}`);
        const taskLinks = page.locator('[data-region="TaskBar"] a');
        await expect(taskLinks).toHaveCount(2); // Its connection and item. Explore Data waits for the records, which are not loaded.

        // The trail shows the same connection and item on the list, the diagram and the item task.
        const trail = page.locator('[data-region="TaskTrail"]');
        await expect(trail.getByText('People')).toBeVisible();
        await expect(trail.getByLabel('DPUse Application Emulator')).toBeVisible();
        const listTrailText = (await trail.textContent()) ?? '';
        await page.getByRole('link', { name: 'Diagram' }).click();
        await expect(page).toHaveURL(new RegExp(`/dataViews/diagram/[^/]+/[^/]+/${dataViewId}`));
        await expect(trail).toHaveText(listTrailText);
        await taskLinks.nth(1).click();
        await expect(page).toHaveURL(new RegExp(`/dataViews/${dataViewId}/items`));
        await expect(trail).toHaveText(listTrailText);

        await taskLinks.first().click();
        await expect(page).toHaveURL(new RegExp(`/dataViews/${dataViewId}/connections`));
    });

    test('opens a data view in the diagram when its node is double-clicked', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse Application Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await page.getByRole('button', { name: 'Table: People' }).click();
        await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Save' }).click();
        await expect(page).toHaveURL(/\/dataViews\/(?!new\/)[^/]+\/items/);
        const dataViewId = /\/dataViews\/([^/]+)\/items/.exec(page.url())?.[1] ?? '';

        // Selected in the list, so the diagram opens at its connection. A click away from every node clears the
        // selection, a click on the node selects it again, and a double-click opens it.
        await page.goto(`/dataViews/list/${dataViewId}`);
        await expect(page.locator('[data-region="TaskTrail"]').getByLabel('DPUse Application Emulator')).toBeVisible(); // The connection has loaded, which the diagram's link needs.
        await page.getByRole('link', { name: 'Diagram' }).click();
        await expect(page).toHaveURL(new RegExp(`/dataViews/diagram/.+/${dataViewId}`));
        const node = page.locator('[data-region="DataViewDiagram"] g[role="button"][aria-label="People"]');
        await expect(node).toHaveCount(1, { timeout: 15_000 }); // The diagram's tool loads when the diagram is first shown.
        await page.locator('[data-region="DataViewDiagram"] svg').first().click({ position: { x: 4, y: 4 } }); // A corner, away from every node.
        await expect(page).not.toHaveURL(new RegExp(`/${dataViewId}$`));
        await node.locator('circle').first().click(); // The node's disc, because the middle of the node's box, which takes in its label, can be empty.
        await expect(page).toHaveURL(new RegExp(`/dataViews/diagram/.+/${dataViewId}`));
        await node.locator('circle').first().dblclick();
        await expect(page).toHaveURL(new RegExp(`/dataViews/${dataViewId}/items`)); // At its item, because its records are not loaded.
    });

    test('keeps the list and the diagram on a narrow screen, with the selected data view’s detail in a sheet over their foot', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse Application Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await page.getByRole('button', { name: 'Table: People' }).click();
        await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Save' }).click();
        await expect(page).toHaveURL(/\/dataViews\/(?!new\/)[^/]+\/items/);
        const dataViewId = /\/dataViews\/([^/]+)\/items/.exec(page.url())?.[1] ?? '';

        // Too narrow for the detail to sit beside the list, so it is a sheet, which starts at its lowest, showing the top of
        // the detail.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`/dataViews/list/${dataViewId}`);
        const sheet = page.getByRole('region', { name: 'Details of the selection' });
        const card = page.locator('[data-region="ConfigCard"]');
        await expect(sheet).toHaveAttribute('data-position', 'summary');
        await expect(sheet.getByRole('heading', { level: 1, name: 'Untitled Data View' })).toBeVisible();
        await expect(card).toBeVisible();

        // The handle raises the sheet to half height, where the detail shows and the list is still on screen.
        await sheet.getByRole('button', { name: 'Show more details' }).click();
        await expect(sheet).toHaveAttribute('data-position', 'half');
        await expect(sheet.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(card).toBeVisible();

        // A drag of the handle moves the sheet to the position nearest to where it is let go: up to its whole height,
        // then most of the way down to its summary. Its close button hides it.
        await dragBy(page, sheet.getByRole('button', { name: 'Show more details' }), -200);
        await expect(sheet).toHaveAttribute('data-position', 'full');
        await dragBy(page, sheet.getByRole('button', { name: 'Show fewer details' }), 600);
        await expect(sheet).toHaveAttribute('data-position', 'summary');
        await sheet.getByRole('button', { name: 'Close details' }).click();
        await expect(sheet).toBeHidden();

        // The diagram stays on screen with the sheet at its summary, whose action opens the data view.
        await expect(page.locator('[data-region="TaskTrail"]').getByLabel('DPUse Application Emulator')).toBeVisible(); // The connection has loaded, which the diagram's link needs.
        await page.getByRole('link', { name: 'Diagram' }).click();
        await expect(page.locator('[data-region="DataViewDiagram"] g[role="button"][aria-label="People"]')).toHaveCount(1, { timeout: 15_000 }); // The diagram's tool loads when the diagram is first shown.
        await page.getByRole('link', { name: 'List' }).click(); // A closed sheet opens again when the selected card is tapped.
        await card.click();
        await expect(sheet).toHaveAttribute('data-position', 'summary');
        await sheet.getByRole('button', { name: 'Open', exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/dataViews/${dataViewId}/items`));
    });

    test('leaves read choices out of a narrow toolbar one at a time, and offers them all in the reading options dialog', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse File Store Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await page.getByRole('button', { name: 'Folder: Encoding Samples' }).click();
        await page.getByRole('button', { name: 'Folder: dpuse' }).click();
        await page.getByRole('button', { name: /cp850_names\.csv/ }).click();

        // At 390px only the last read choices leave the toolbar. The first ones stay in it.
        await page.setViewportSize({ width: 390, height: 820 });
        await expect(page.getByLabel('Encoding', { exact: true })).toBeVisible();
        await expect(page.getByLabel('Value delimiter', { exact: true })).toHaveCount(0);
        const moreOptionsButton = page.getByRole('button', { name: 'More options for cp850_names.csv' });
        const readingOptionsDialog = page.getByRole('dialog', { name: 'Reading Options' });
        await moreOptionsButton.click();
        // The dialog has every choice, whether or not the toolbar still shows it.
        await expect(readingOptionsDialog.getByLabel('Encoding', { exact: true })).toBeVisible();
        await expect(readingOptionsDialog.getByLabel('Value delimiter', { exact: true })).toBeVisible();
        // The parser has no Auto, because none is detected. The default parser is selected until the user chooses.
        await expect(readingOptionsDialog.getByLabel('Parser', { exact: true })).toHaveValue('dpuse-tool-rust-csv-core-parser');
        await expect(readingOptionsDialog.getByLabel('Parser', { exact: true }).locator('option', { hasText: 'Default' })).toHaveCount(1);
        // The record delimiter starts on the one detected.
        await expect(readingOptionsDialog.getByLabel('Record delimiter', { exact: true })).toHaveValue('auto');
        for (const name of ['Source', 'Delimiters', 'Structure', 'Values', 'Limits', 'Destination']) {
            await expect(readingOptionsDialog.getByRole('group', { name, exact: true })).toBeVisible();
        }
        // The default parser finds the line endings itself and reads quotes strictly, so those settings, and every
        // other it does not take, keep their place, disabled, on their defaults.
        await expect(readingOptionsDialog.getByLabel('Record delimiter', { exact: true })).toBeDisabled();
        await expect(readingOptionsDialog.getByRole('textbox', { name: 'Your record delimiter' })).toBeDisabled();
        await expect(readingOptionsDialog.getByLabel('Quote character', { exact: true })).toHaveValue('default');
        await expect(readingOptionsDialog.getByLabel('Escape character', { exact: true })).toHaveValue('default');
        await expect(readingOptionsDialog.getByRole('checkbox', { name: 'Allow stray quotes inside a value' })).toBeDisabled();
        await expect(readingOptionsDialog.getByLabel('Lines to skip', { exact: true })).toBeDisabled();
        await expect(readingOptionsDialog.getByLabel('Uneven records', { exact: true })).toBeDisabled();
        await expect(readingOptionsDialog.getByRole('checkbox', { name: 'Skip empty lines' })).toBeDisabled();
        await expect(readingOptionsDialog.getByLabel('Trim spaces', { exact: true })).toBeDisabled();
        await expect(readingOptionsDialog.getByLabel('Records to read', { exact: true })).toBeDisabled();
        await expect(readingOptionsDialog.getByLabel('Longest record', { exact: true })).toBeDisabled();
        // The settings every parser takes can still be chosen.
        await expect(readingOptionsDialog.getByLabel('Headers', { exact: true })).toBeEnabled();
        // Nothing is changed yet, so there is nothing to apply.
        await expect(readingOptionsDialog.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled();

        // Two choices are set, and the item is read once with both.
        await readingOptionsDialog.getByLabel('Value delimiter', { exact: true }).selectOption(';');
        await readingOptionsDialog.getByLabel('Headers', { exact: true }).selectOption('no');
        await readingOptionsDialog.getByRole('button', { name: 'Apply', exact: true }).click();
        await expect(readingOptionsDialog).toBeHidden();
        await moreOptionsButton.click();
        await expect(readingOptionsDialog.getByLabel('Value delimiter', { exact: true })).toHaveValue(';');
        await expect(readingOptionsDialog.getByLabel('Headers', { exact: true })).toHaveValue('no');
        await readingOptionsDialog.getByRole('button', { name: 'Cancel', exact: true }).click();

        // At 320px the encoding leaves the toolbar too, and takes its compare button with it. The comparison opens
        // over the reading options dialog, which is still open, with its choices kept, once the comparison closes.
        await page.setViewportSize({ width: 320, height: 820 });
        await expect(page.getByLabel('Encoding', { exact: true })).toHaveCount(0);
        await moreOptionsButton.click();
        await readingOptionsDialog.getByLabel('Headers', { exact: true }).selectOption('yes');
        await readingOptionsDialog.getByRole('button', { name: 'Compare encodings…' }).click();
        const encodingDialog = page.getByRole('dialog', { name: 'Compare Encodings' });
        await expect(encodingDialog.getByRole('listbox')).toBeVisible();

        await encodingDialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(encodingDialog).toBeHidden();
        await expect(readingOptionsDialog.getByLabel('Headers', { exact: true })).toHaveValue('yes');
        await expect(readingOptionsDialog.getByRole('button', { name: 'Apply', exact: true })).toBeEnabled();
    });

    test('reads a file with a value delimiter the user types', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse File Store Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await page.getByRole('button', { name: 'Folder: Encoding Samples' }).click();
        await page.getByRole('button', { name: 'Folder: dpuse' }).click();
        await page.getByRole('button', { name: /cp850_names\.csv/ }).click();

        // 'Other…' shows a field and reads nothing until a delimiter is typed in it.
        await page.getByLabel('Value delimiter', { exact: true }).selectOption('other');
        const field = page.getByRole('textbox', { name: 'Your value delimiter' });
        await expect(field).toBeFocused();
        await field.fill(';');
        await field.press('Enter');

        await expect(page.getByLabel('Value delimiter', { exact: true })).toHaveValue('other');
        await expect(page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Discard' })).toBeEnabled();
    });

    test('audits less of an item again after a larger audit', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse File Store Emulator', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await page.getByRole('button', { name: 'Folder: Application' }).click();
        await page.getByRole('button', { name: 'Folder: HR' }).click();
        await page.getByRole('button', { name: 'Folder: Workforce' }).click();
        await page.getByRole('button', { name: /engagements\.csv/ }).click();

        // The preview reads the first 64 kB, which is only part of the item.
        const auditStatus = page.locator('[data-region="StatusBar"]').first();
        await expect(auditStatus).toContainText('Audited 1,233 records');

        const auditButton = page.getByRole('button', { name: 'Audit', exact: true });
        await auditButton.click();
        await page.getByRole('menuitem', { name: 'All', exact: true }).click();
        await expect(auditStatus).toContainText('Audited all 29,713 records');

        // The preview's own size runs an audit as every other size does, which replaces the larger one. The share of the
        // item is checked, not the count, because an audit counts the record its size cuts short.
        await auditButton.click();
        await page.getByRole('menuitem', { name: '64 kB', exact: true }).click();
        await expect(auditStatus).toContainText('(4.38% of the item)');
    });

    // Browser Files keeps the files in this browser, and each test starts in a fresh browser context, so its list starts empty.
    test('adds a file to Browser Files, then renames and deletes it from the list', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Firefox and WebKit fail to load the page at random, as the first test says.
        test.skip(browserName !== 'chromium', 'Firefox and WebKit fail to load the page at random.');

        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse Browser Files (OPFS)', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await expect(page).toHaveURL(/\/dataViews\/[^/]+\/items/);

        await page.locator('[data-region="PillButton"]').getByText('Add files', { exact: true }).click();
        const addFilesDialog = page.getByRole('dialog', { name: 'Add Files' });
        const fileChooserPromise = page.waitForEvent('filechooser');
        await addFilesDialog.getByRole('button', { name: 'Choose files' }).click();
        const fileChooser = await fileChooserPromise;
        await fileChooser.setFiles({ buffer: Buffer.from('name,age\nAda,36\n'), mimeType: 'text/csv', name: 'people.csv' });
        await expect(addFilesDialog.getByText('Added', { exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(addFilesDialog).toBeHidden();

        await page.getByRole('button', { name: 'Rename people.csv' }).click();
        const renameDialog = page.getByRole('dialog', { name: 'Rename File' });
        await renameDialog.getByLabel('Name').fill('staff.csv');
        await renameDialog.getByRole('button', { name: 'Rename', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Rename staff.csv' })).toBeVisible();

        await page.getByRole('button', { name: 'Delete staff.csv' }).click();
        await page.getByRole('alertdialog', { name: 'Delete File?' }).getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Delete staff.csv' })).toBeHidden();
    });

    // A test cannot choose a folder in the browser's picker, so the picker is replaced by one that returns a folder in the
    // browser's private file system. That is a real folder handle, which the connector reads in the engine's worker.
    test('adds a folder to Local Files, reads its files, and removes it from the list', async ({ browserName, page }) => {
        // eslint-disable-next-line playwright/no-skipped-test -- Only Chromium has a folder picker, and the other browsers fail to load the page at random.
        test.skip(browserName !== 'chromium', 'Only Chromium can open a folder on the computer.');

        await page.addInitScript(() => {
            Object.assign(globalThis, {
                showDirectoryPicker: async (): Promise<FileSystemDirectoryHandle> => {
                    const rootFolder = await navigator.storage.getDirectory();
                    const folder = await rootFolder.getDirectoryHandle('sales', { create: true });
                    const fileHandle = await folder.getFileHandle('people.csv', { create: true });
                    const writable = await fileHandle.createWritable();
                    await writable.write('name,age\nAda,36\n');
                    await writable.close();
                    return folder;
                }
            });
        });
        await page.goto('/dataViews/list');
        await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click();
        await page.getByRole('button', { name: 'DPUse Local Files', exact: true }).click();
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        await expect(page).toHaveURL(/\/dataViews\/[^/]+\/items/);

        const addFolderPill = page.locator('[data-region="PillButton"]').getByText('Add folder', { exact: true });
        await addFolderPill.click();
        await page.getByRole('button', { name: 'Remove sales' }).click();
        await page.getByRole('alertdialog', { name: 'Remove Folder?' }).getByRole('button', { name: 'Remove', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Remove sales' })).toBeHidden();

        await addFolderPill.click();
        await page.getByRole('button', { name: 'Folder: sales' }).click();
        await expect(page.getByText('people.csv', { exact: true })).toBeVisible();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Drags the element down by the given distance, or up when it is negative, in steps, as a pointer moves.
async function dragBy(page: Page, locator: Locator, distance: number): Promise<void> {
    await locator.hover(); // Waits for the element to stop moving, which a sheet still sliding has not.
    const box = await locator.boundingBox();
    if (box == null) throw new Error('The element to drag is not on screen.');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distance, { steps: 8 });
    await page.mouse.up();
}
