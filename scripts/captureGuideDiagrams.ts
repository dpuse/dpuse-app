// Captures the Workbench diagrams in the user guide as images, for the app's library, which shows a guide page as plain
// markdown and so cannot draw them as the site does. Run 'node scripts/captureGuideDiagrams.ts' after a release of
// dpuse-kb that changes a diagram, or set 'DPUSE_SITE_URL' to a site running locally. Look over the images before
// committing them in dpuse-kb.

// ── External Dependencies & Registrations
import { chromium } from '@playwright/test';
import path from 'node:path';
import process from 'node:process';
import { readFile } from 'node:fs/promises';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const SITE_URL = process.env.DPUSE_SITE_URL ?? 'https://www.dpuse.app';
const GUIDE_DIRECTORY = path.join(import.meta.dirname, '../../dpuse-kb/docs');

// The guide pages that hold diagrams. The images go in each page's own 'images' folder, named after the diagram's scene.
const PAGE_SLUGS = ['getting-started/find-your-way-around'];

const VIEWPORT = { width: 1280, height: 900 }; // Wide enough for the site to show a page's text at its full width.
const APPEARANCES = ['light', 'dark'] as const; // The site follows the browser's appearance until a visitor chooses one.

// ── Initialisation ───────────────────────────────────────────────────────────────────────────────────────────────────

// A fixed window and scale, so a new capture differs from the last only where a diagram has changed. Each diagram is
// captured in both appearances, and the dark one takes '-dark' before its extension.
const browser = await chromium.launch();
try {
    for (const appearance of APPEARANCES) {
        const context = await browser.newContext({ colorScheme: appearance, deviceScaleFactor: 2, locale: 'en-GB', viewport: VIEWPORT });
        const page = await context.newPage();
        for (const pageSlug of PAGE_SLUGS) {
            const markdown = await readFile(path.join(GUIDE_DIRECTORY, `${pageSlug}.md`), 'utf-8');
            await page.goto(`${SITE_URL}/guide/${pageSlug}`);
            for (const match of markdown.matchAll(/<WorkbenchDiagram scene="(?<scene>[^"]+)" description="(?<description>[^"]+)" \/>/g)) {
                const { description = '', scene = '' } = match.groups ?? {};
                const fileName = appearance === 'dark' ? `workbench-${scene}-dark.png` : `workbench-${scene}.png`;
                // The site names each diagram by its description, which is the only thing that tells two diagrams apart.
                await page
                    .getByRole('img', { name: description, exact: true })
                    .screenshot({ animations: 'disabled', path: path.join(GUIDE_DIRECTORY, path.dirname(pageSlug), 'images', fileName) });
                console.log(`Captured ${fileName}`);
            }
        }
        await context.close();
    }
} finally {
    await browser.close();
}
