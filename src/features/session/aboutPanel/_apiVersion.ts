// ── DPUse Framework
import { buildFetchError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { DPUSE_API_HOST } from '@/observability/eventTracking';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The version of the DPUse API that answers this app. The API is not in the module list the config monitor receives,
// so it is asked directly: its 'ping' route answers with its own config.
export async function retrieveApiVersion(): Promise<string> {
    const response = await fetch(`https://${DPUSE_API_HOST}/ping`);
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve the API’s version.', 'dpuse-app._apiVersion.retrieveApiVersion');

    return ((await response.json()) as { version: string }).version;
}
