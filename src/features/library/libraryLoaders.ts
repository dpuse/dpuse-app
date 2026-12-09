// ── External Dependencies & Registrations
import type { Component } from 'vue';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The library pane loads on demand. The pane and its prefetch share one loader, so both fetch the same chunk and the
// open that follows a prefetch finds it already in the browser.

export function loadLibraryLayout(): Promise<{ default: Component }> {
    return import('./LibraryLayout.vue');
}

// Starts fetching the library while the user points at or focuses its toggle, so the pane opens without a spinner.
// Never rejects.
export async function prefetchLibrary(): Promise<void> {
    try {
        await loadLibraryLayout();
    } catch {
        // Ignored, because the pane fetches again when it opens and shows that failure itself.
    }
}
