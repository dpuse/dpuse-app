// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, type Ref, ref } from 'vue';

// ── Local Framework
import { useDelayedPending } from '@/composables/useDelayedPending';
import { VISIBLE_DELAY_MS } from '@/utilities/index.ts';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('useDelayedPending', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('becomes visible only once a wait has run for the visible delay', () => {
        const { pendingIsVisible } = build();

        vi.advanceTimersByTime(VISIBLE_DELAY_MS - 1);
        expect(pendingIsVisible.value).toBe(false);

        vi.advanceTimersByTime(1);
        expect(pendingIsVisible.value).toBe(true);
    });

    it('never becomes visible for a wait that ends within the visible delay', async () => {
        const { isPending, pendingIsVisible } = build();

        vi.advanceTimersByTime(VISIBLE_DELAY_MS - 1);
        isPending.value = false;
        await nextTick();
        vi.advanceTimersByTime(VISIBLE_DELAY_MS);

        expect(pendingIsVisible.value).toBe(false);
    });

    it('stops being visible as soon as the wait ends, and waits again for the next one', async () => {
        const { isPending, pendingIsVisible } = build();
        vi.advanceTimersByTime(VISIBLE_DELAY_MS);

        isPending.value = false;
        await nextTick();
        expect(pendingIsVisible.value).toBe(false);

        isPending.value = true;
        await nextTick();
        expect(pendingIsVisible.value).toBe(false);

        vi.advanceTimersByTime(VISIBLE_DELAY_MS);
        expect(pendingIsVisible.value).toBe(true);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A wait that has already started, as a screen's is when it opens.
function build(): { isPending: Ref<boolean>; pendingIsVisible: Readonly<Ref<boolean>> } {
    const isPending = ref(true);
    return { isPending, pendingIsVisible: useDelayedPending(isPending) };
}
