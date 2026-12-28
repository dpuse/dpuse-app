// Captures the screenshots for the user guide in dpuse-kb, by walking through the app as a guest with sample data.
// Run 'npm run dev' first, then 'node scripts/captureGuideScreenshots.ts [outputDirectory]'. Each image goes in the
// 'images' folder of the guide page it belongs to, or they all go in the output directory when one is given. Look over
// the images before committing them in dpuse-kb, because a screen caught mid-change would be published as it is.

// ── External Dependencies & Registrations
import path from 'node:path';
import process from 'node:process';
import { chromium, type Locator, type Page } from '@playwright/test';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Screenshot {
    fileName: string;
    folder?: string; // The folder of the image's guide page in dpuse-kb's 'docs', when it is not Establish Data Views.
    capture: (page: Page) => Promise<Area>; // Leaves the page showing what the screenshot is of, and says which part to keep.
}

type Appearance = (typeof APPEARANCES)[number];

interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const APPEARANCES = ['light', 'dark'] as const; // The app follows the browser's appearance until a user chooses one.
const BASE_URL = process.env.DPUSE_APP_URL ?? 'https://localhost:5173';
const GUIDE_DIRECTORY = path.join(import.meta.dirname, '../../dpuse-kb/docs');
const OUTPUT_DIRECTORY = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../../dpuse-kb/docs/studio/establish-data-views/images'));
const READY_TIMEOUT = 30_000; // The first screen waits for the engine and the connector list to load.

// The guide shows each image in a column about 690px wide. A window not much wider keeps a cropped part near that width,
// so its text is shrunk little, if at all.
const VIEWPORT = { width: 1024, height: 900 }; // Tall enough for the whole of the connection's detail.
const WIDE_VIEWPORT = { width: 1600, height: 900 };
const PREVIEW_VIEWPORT = { width: 1024, height: 520 }; // Short enough that a preview shows only its first few records above its status line.
const SHORT_VIEWPORT = { width: 1024, height: 560 }; // Short enough that a dialog's description box shrinks to fit, so its Save button stays in view. // Wide enough for the preview's toolbar to show each setting's value beside its icon.

// The floating pill sits over the content each screenshot is of, and is not what any of them is about. It is hidden
// only as each screenshot is taken, because the walk-through uses its buttons, and floating, it moves nothing else.
const HIDDEN_CONTROLS_CSS = '[data-region="DataViewPill"], [data-region="PillButton"] { visibility: hidden !important; }';

// The part of a screenshot its section of the guide talks about, outlined in dark orange, as GitHub Docs does. An
// outline takes no space, so it moves nothing. It is drawn only as the screenshot is taken. Every outlined part touches
// an edge that would cut off an outline drawn outside it, such as a toolbar's, so the outline is drawn inside the part.
const HIGHLIGHT_CSS = '[data-guide-highlight] { outline: 2px solid #bc4c00 !important; outline-offset: -2px; border-radius: 4px; }';

// The item-changed notice shows for sample files on a new data view, which is not what the guide describes. It is hidden
// as each page loads, before anything is measured, because removing it moves everything below it.
const HIDDEN_NOTICES_CSS = '[data-region="ItemChangedNotice"] { display: none !important; }';

// The screenshots run in order on one page, each starting where the one before left off, as a user would. Each keeps
// only the part of the screen its section of the guide describes.
const SCREENSHOTS: Screenshot[] = [
    // A data view of the HR team's engagements file, from connection to loaded records, which is then saved.
    {
        fileName: 'select-connection.png',
        async capture(page): Promise<Area> {
            await page.goto(`${BASE_URL}/dataViews/list`);
            await page.locator('[data-region="EmptyPlaceholder"]').getByText('Data View', { exact: true }).click(); // An empty list has no 'Data View' pill, only its placeholder's button.
            await page.getByRole('button', { name: 'DPUse File Store Emulator', exact: true }).click({ timeout: READY_TIMEOUT });
            const detail = page.locator('[data-region="SelectConnectionPanel"]');
            await detail.getByText('Used By', { exact: true }).waitFor(); // The connection's detail has filled in.

            // The detail, down to the connector's facts. The Hide section after them is not described in the guide.
            const detailBox = await measure(detail);
            const lastFactBox = await measure(detail.getByText('Category', { exact: true }));
            return { ...detailBox, height: lastFactBox.y + lastFactBox.height + 16 - detailBox.y };
        }
    },
    {
        fileName: 'select-item.png',
        async capture(page): Promise<Area> {
            await page.setViewportSize(PREVIEW_VIEWPORT);
            await page.getByRole('button', { name: 'Select', exact: true }).click();
            await openFolders(page, ['Application', 'HR', 'Workforce']);
            await openItem(page, 'engagements.csv');
            return await measurePreview(page);
        }
    },
    {
        fileName: 'audit-menu.png',
        async capture(page): Promise<Area> {
            const auditButton = page.getByRole('button', { name: 'Audit', exact: true });
            await auditButton.click();
            await highlight(auditButton);
            const menuBox = await measure(page.getByRole('menu'));
            const toolbarArea = await measureToolbar(page);
            return { ...toolbarArea, height: menuBox.y + menuBox.height + 12 - toolbarArea.y };
        }
    },
    {
        fileName: 'explore-data.png',
        async capture(page): Promise<Area> {
            await page.keyboard.press('Escape'); // Closes the Audit menu.
            await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Explore', exact: true }).click();
            await page
                .getByText(/^Loaded /)
                .first()
                .waitFor({ timeout: READY_TIMEOUT });
            const panel = page.locator('[data-region="InvestigateDataPanel"]');
            await highlight(panel.getByRole('tablist', { name: 'View the data as', exact: true }));
            return await measure(panel);
        }
    },

    // The saved data view, as the list and the diagram show it.
    {
        fileName: 'data-view-card.png',
        async capture(page): Promise<Area> {
            await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Save', exact: true }).click();
            await page.waitForURL(/\/dataViews\/(?!new\/)[^/]+\//); // Saved, so it has its own id.
            await page.setViewportSize(VIEWPORT); // Back from the shorter window the previews were captured in.
            await page.locator('[data-region="TaskLayoutViews"]').getByRole('link', { name: 'List' }).click();
            const card = page.locator('[data-region="ConfigCard"]').first();
            await card.waitFor();
            return await measure(card);
        }
    },
    {
        fileName: 'data-view-detail.png',
        async capture(page): Promise<Area> {
            await page.locator('[data-region="ConfigCard"]').first().click();

            // The detail, down to its columns. Below them a floating scroll button covers the item's own details.
            const detail = page.locator('[data-region="DataViewDetail"]');
            const detailBox = await measure(detail);
            const columnsBox = await measure(detail.getByRole('table').first());
            return { ...detailBox, height: columnsBox.y + columnsBox.height + 16 - detailBox.y };
        }
    },
    {
        fileName: 'edit-data-view.png',
        async capture(page): Promise<Area> {
            await page.setViewportSize(SHORT_VIEWPORT);
            await page.getByRole('button', { name: /^Edit / }).click();
            return await measure(page.locator('[data-region="Dialog"][open]'));
        }
    },
    {
        fileName: 'data-view-diagram.png',
        async capture(page): Promise<Area> {
            await page.keyboard.press('Escape'); // Closes the edit dialog without saving.
            await page.setViewportSize(VIEWPORT); // Back from the shorter window the edit dialog was captured in.
            await page.locator('[data-region="TaskLayoutViews"]').getByRole('link', { name: 'Diagram' }).click();
            const diagram = page.locator('[data-region="DataViewDiagram"]');
            await diagram.locator('g[role="button"]').first().waitFor({ timeout: READY_TIMEOUT }); // The diagram's tool loads when the diagram is first shown.
            // The nodes and their names, without the empty space around them. A node or name near an edge of the diagram
            // puts the margin over what is beside the diagram, so the area is kept within the diagram's sides.
            const nodesArea = await measureAll(diagram.locator('g[role="button"], text'), 32);
            const diagramBox = await measure(diagram);
            const left = Math.max(nodesArea.x, diagramBox.x);
            const right = Math.min(nodesArea.x + nodesArea.width, diagramBox.x + diagramBox.width);
            return { ...nodesArea, x: left, width: right - left };
        }
    },

    // A second data view, of small sample files whose reading DPUse works out for itself, rather than having it set by a
    // resource file beside them as the engagements file does.
    {
        fileName: 'read-settings.png',
        async capture(page): Promise<Area> {
            await page.goto(`${BASE_URL}/dataViews/list`);
            await page.locator('[data-region="PillButton"]').getByText('Data View', { exact: true }).click();
            await page.getByRole('button', { name: 'DPUse File Store Emulator', exact: true }).click({ timeout: READY_TIMEOUT });
            await page.getByRole('button', { name: 'Select', exact: true }).click();
            await openFolders(page, ['Type Samples', 'people']);
            await openItem(page, 'people.csv');
            await page.setViewportSize(WIDE_VIEWPORT);
            await page.getByText('utf-8', { exact: true }).locator('visible=true').waitFor(); // The toolbar has room to show the values.

            // The Format and Encoding lists, which the guide's section is about. Each is a clear 'select' laid over its
            // icon and value, so the outline goes on the box around them.
            const formatBox = page.getByRole('combobox', { name: 'Format', exact: true }).locator('..');
            const encodingBox = page.getByRole('combobox', { name: 'Encoding', exact: true }).locator('..');
            await highlight(formatBox);
            await highlight(encodingBox);
            const toolbarBox = await measureToolbar(page);
            const encodingArea = await measure(encodingBox);
            return { ...toolbarBox, width: encodingArea.x + encodingArea.width + 6 - toolbarBox.x };
        }
    },
    {
        fileName: 'column-detail.png',
        async capture(page): Promise<Area> {
            await page.setViewportSize(VIEWPORT); // Back from the wider window the read settings were captured in.
            await openColumnDetail(page, 'joined');

            // The detail down to its last setting, without the empty space below it.
            const detail = page.locator('[data-region="ColumnDetail"]');
            const detailBox = await measure(detail);
            const lastSettingBox = await measure(detail.getByText('Ignore column when loading', { exact: true }));
            return { ...detailBox, height: lastSettingBox.y + lastSettingBox.height + 24 - detailBox.y };
        }
    },
    {
        fileName: 'column-values.png',
        async capture(page): Promise<Area> {
            await openColumnDetail(page, 'score');
            await page
                .locator('[data-region="ColumnDetail"]')
                .getByRole('tab', { name: /^Values/ })
                .click();

            // The tab down to its fifth value in order. The rest of the list repeats the same kind of row.
            const detail = page.locator('[data-region="ColumnDetail"]');
            const detailBox = await measure(detail);
            const fifthValueBox = await measure(detail.getByRole('list').last().getByRole('listitem').nth(4));
            return { ...detailBox, height: fifthValueBox.y + fifthValueBox.height + 2 - detailBox.y };
        }
    },
    {
        fileName: 'structure-tab.png',
        async capture(page): Promise<Area> {
            await page.keyboard.press('Escape'); // Closes the column's detail.
            await openItem(page, 'people.json');
            await page.getByRole('tab', { name: 'Structure', exact: true }).click();
            await page.getByRole('treeitem').filter({ hasNotText: 'Reading…' }).nth(1).waitFor(); // The file's top level has been read.

            // The preview down to the fifth item of the whole file. The rest of the tree repeats the same kind of line.
            const previewArea = await measurePreview(page);
            const fifthItemBox = await measure(page.getByRole('treeitem').nth(5));
            return { ...previewArea, height: fifthItemBox.y + fifthItemBox.height - previewArea.y };
        }
    },
    {
        fileName: 'compare-encodings.png',
        async capture(page): Promise<Area> {
            await page.locator('[data-region="TaskTrail"]').getByLabel('DPUse File Store Emulator').click(); // Back to the top folder.
            await openFolders(page, ['Encoding Samples', 'dpuse']);
            await openItem(page, 'windows-1252_names.csv');
            // The compare button follows the Encoding list, and is in the reading options dialog when the toolbar has no room for the two.
            const compareButton = page.getByRole('button', { name: 'Compare encodings…', exact: true });
            if (!(await compareButton.isVisible())) await page.getByRole('button', { name: /^More options for / }).click();
            await compareButton.click();
            const dialog = page.locator('[data-region="Dialog"][open]');
            await dialog
                .getByText(/unreadable character/)
                .first()
                .waitFor({ timeout: READY_TIMEOUT });
            return await measure(dialog);
        }
    },

    // The Manage Plugins dialog, which Manage Your Plugins describes.
    {
        fileName: 'manage-plugins.png',
        folder: 'settings',
        async capture(page): Promise<Area> {
            await page.goto(`${BASE_URL}/?dlg=plugins`);
            const dialog = page.locator('[data-region="Dialog"][open]');
            await dialog.locator('[data-region="ConfigCard"]').last().waitFor({ timeout: READY_TIMEOUT }); // The overview's cards arrive after the dialog's frame.

            // The list of the kinds of plugin, which the guide's section is about.
            const pluginsListId = await dialog.getByRole('button', { name: 'Manage Your Plugins', exact: true }).getAttribute('aria-controls');
            if (pluginsListId == null) throw new Error("The 'Manage Your Plugins' button names no list.");
            await highlight(dialog.locator(`[id="${pluginsListId}"]`));
            await dialog.locator(':focus').blur(); // A dialog opened by its link focuses its close button with a ring, which one opened from the menu with a mouse does not show.

            // The dialog down to its last card, without the empty space below it.
            const dialogBox = await measure(dialog);
            const lastCardBox = await measure(dialog.locator('[data-region="ConfigCard"]').last());
            return { ...dialogBox, height: lastCardBox.y + lastCardBox.height + 16 - dialogBox.y };
        }
    }
];

// ── Initialisation ───────────────────────────────────────────────────────────────────────────────────────────────────

// A fixed window and scale, so a new capture differs from the last only where the app has changed. The walk-through
// runs once in each appearance, as a new guest each time, and a dark image takes '-dark' before its extension.
const browser = await chromium.launch();
try {
    for (const appearance of APPEARANCES) {
        const context = await browser.newContext({ colorScheme: appearance, deviceScaleFactor: 2, locale: 'en-GB', viewport: VIEWPORT });
        await context.addInitScript((css) => {
            document.addEventListener('DOMContentLoaded', () => {
                const style = document.createElement('style');
                style.textContent = css;
                document.head.append(style);
            });
        }, HIDDEN_NOTICES_CSS);
        const page = await context.newPage();
        for (const screenshot of SCREENSHOTS) {
            const outputPath = constructOutputPath(screenshot, appearance);
            let area: Area;
            try {
                area = await screenshot.capture(page);
            } catch (error) {
                await page.screenshot({ path: path.join(path.dirname(outputPath), `failed-${path.basename(outputPath)}`) }); // Shows where the walk-through stopped.
                throw error;
            }
            await page.screenshot({ animations: 'disabled', clip: area, path: outputPath, style: HIDDEN_CONTROLS_CSS + HIGHLIGHT_CSS });
            await page.evaluate(() => {
                for (const element of document.querySelectorAll<HTMLElement>('[data-guide-highlight]')) delete element.dataset.guideHighlight;
            }); // The next screenshot outlines its own part.
            console.log(`Captured ${path.basename(outputPath)}`);
        }
        await context.close();
    }
} finally {
    await browser.close();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// An output directory given on the command line takes every image, so a trial run leaves the guide's own images alone.
function constructOutputPath(screenshot: Screenshot, appearance: Appearance): string {
    const directory = process.argv.length <= 2 && screenshot.folder !== undefined ? path.join(GUIDE_DIRECTORY, screenshot.folder, 'images') : OUTPUT_DIRECTORY;
    return path.join(directory, appearance === 'dark' ? screenshot.fileName.replace(/\.png$/, '-dark.png') : screenshot.fileName);
}

// Waits for anything still sliding or fading in, such as a dialog or a detail panel, so the box is where it comes to rest.
async function measure(locator: Locator): Promise<Area> {
    await locator.page().evaluate(async () => {
        // A transition starts a frame after its element is added, so it is not running yet when a click has just added it.
        await new Promise((resolve) => {
            requestAnimationFrame(() => {
                requestAnimationFrame(resolve);
            });
        });
        // A spinner never ends, and neither does an animation driven by scrolling, such as a scroll area's fades, which has no document timeline.
        const endingAnimations = document
            .getAnimations()
            .filter((animation) => animation.timeline instanceof DocumentTimeline && animation.effect?.getComputedTiming().endTime !== Infinity);
        await Promise.allSettled(endingAnimations.map(async (animation) => animation.finished)); // An animation whose element is removed is cancelled, which is over just the same.
    });
    const box = await locator.boundingBox();
    if (box == null) throw new Error(`Nothing on screen to measure for ${String(locator)}.`);
    return box;
}

// The smallest area holding every element the locator finds, with a margin around it.
async function measureAll(locator: Locator, margin: number): Promise<Area> {
    const elements = await locator.all();
    const boxes = await Promise.all(elements.map(async (element) => measure(element)));
    const left = Math.min(...boxes.map((box) => box.x)) - margin;
    const top = Math.min(...boxes.map((box) => box.y)) - margin;
    const right = Math.max(...boxes.map((box) => box.x + box.width)) + margin;
    const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + margin;
    return { x: left, y: top, width: right - left, height: bottom - top };
}

// Marks elements for 'HIGHLIGHT_CSS' to outline.
async function highlight(locator: Locator): Promise<void> {
    await locator.evaluate((element) => {
        element.dataset.guideHighlight = '';
    });
}

// Opens each folder in turn, from the one the list shows.
async function openFolders(page: Page, folderNames: string[]): Promise<void> {
    for (const folderName of folderNames) await page.getByRole('button', { name: `Folder: ${folderName}`, exact: true }).click({ timeout: READY_TIMEOUT });
}

// Selects a file and waits for its preview. The list draws only the rows in view, so it scrolls until the file appears.
async function openItem(page: Page, fileName: string): Promise<void> {
    const list = page.locator('[data-region="Grid"]');
    const item = page.getByRole('button', { name: `File: ${fileName}`, exact: true });
    await list.getByRole('button').first().waitFor({ timeout: READY_TIMEOUT });
    await list.hover();
    for (let attempt = 0; (await item.count()) === 0; attempt++) {
        if (attempt === 40) throw new Error(`'${fileName}' is not in the list.`);
        await page.mouse.wheel(0, 300);
        await page.waitForTimeout(150); // Lets the list draw the rows scrolled into view.
    }
    await item.click();
    await page.getByRole('tablist', { name: `View ${fileName} as` }).waitFor({ timeout: READY_TIMEOUT }); // The preview is of this file, not the one before.
    await page.getByText(/^Showing /).waitFor({ timeout: READY_TIMEOUT });
}

async function openColumnDetail(page: Page, columnName: string): Promise<void> {
    await page.getByRole('columnheader').getByRole('button', { name: columnName, exact: true }).click();
    await page.locator('[data-region="ColumnDetail"]').waitFor();
}

// The preview beside the list of items: its toolbar, its records and its status line.
async function measurePreview(page: Page): Promise<Area> {
    const listBox = await measure(page.locator('[data-region="Grid"]'));
    const statusBox = await measure(page.locator('[data-region="StatusBar"]').first());
    const x = listBox.x + listBox.width;
    return { x, y: listBox.y, width: VIEWPORT.width - x, height: statusBox.y + statusBox.height - listBox.y };
}

// The preview's toolbar: the row of read settings and tabs above the records.
async function measureToolbar(page: Page): Promise<Area> {
    return await measure(page.getByRole('tablist', { name: /^View .+ as$/ }).locator('..'));
}
