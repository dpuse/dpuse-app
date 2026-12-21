// ── External Dependencies & Registrations
import { computed, ref } from 'vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type DecoderLoadStateId = 'notLoaded' | 'loading' | 'loaded';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The decoder tool reads the encodings the browser has no decoder for. The engine loads it in its worker the first time
// one of them is read and keeps it for the session, but reports only the finished read. So the app works the state out
// from its own reads: loading while the first read of such an encoding is under way, and loaded once one has finished.
// Held outside any component, because the tool stays loaded when the screen that asked for it has gone.
const decoderIsLoaded = ref(false);
const pendingDecoderReadCount = ref(0);

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

export const decoderLoadStateId = computed<DecoderLoadStateId>(() => {
    if (decoderIsLoaded.value) return 'loaded';
    return pendingDecoderReadCount.value > 0 ? 'loading' : 'notLoaded';
});

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Runs a read of an encoding only the decoder tool reads, and follows it. A read that fails leaves the tool not loaded,
// because the failure may have been the tool's own load.
export async function trackDecoderRead<TResult>(read: () => Promise<TResult>): Promise<TResult> {
    if (decoderIsLoaded.value) return read();
    pendingDecoderReadCount.value++;
    try {
        const result = await read();
        decoderIsLoaded.value = true;
        return result;
    } finally {
        pendingDecoderReadCount.value--;
    }
}

// For a read that turned out to need the decoder tool, such as one whose detected encoding only the tool reads.
export function recordDecoderLoaded(): void {
    decoderIsLoaded.value = true;
}
