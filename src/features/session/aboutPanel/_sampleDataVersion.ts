// ── DPUse Framework
import { buildFetchError } from '@dpuse/dpuse-shared';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const SAMPLE_DATA_HOST = 'sample-data-eu.dpuse.app';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The version of the sample data the connectors read. The sample data is not a module, so it is not in the module list
// the config monitor receives. Each release publishes its config beside the files.
export async function retrieveSampleDataVersion(): Promise<string> {
    const response = await fetch(`https://${SAMPLE_DATA_HOST}/config.json`);
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve the sample data’s version.', 'dpuse-app._sampleDataVersion.retrieveSampleDataVersion');

    return ((await response.json()) as { version: string }).version;
}
