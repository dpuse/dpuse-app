// ── DPUse Framework
import { buildFetchError } from '@dpuse/dpuse-shared';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const WEBSITE_CONFIG_URL = 'https://www.dpuse.app/kb/config.json'; // Under 'kb/', the only part of the website that lets the app read its files.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The version of the website, which is the knowledge base's. The website is not in the module list the config monitor
// receives. Each build of it publishes the knowledge base's config beside the library's pages.
export async function retrieveWebsiteVersion(): Promise<string> {
    const response = await fetch(WEBSITE_CONFIG_URL);
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve the website’s version.', 'dpuse-app._websiteVersion.retrieveWebsiteVersion');

    return ((await response.json()) as { version: string }).version;
}
