// ── External Dependencies & Registrations
import { useTimeoutFn } from '@vueuse/core';
import { type MaybeRefOrGetter, readonly, type Ref, ref, toValue, watch } from 'vue';

// ── Local Framework
import { VISIBLE_DELAY_MS } from '@/utilities/index.ts';

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// Whether a wait has run long enough to say so. A pending label or spinner shown at once flashes when the wait ends
// quickly, so it is shown only once the wait has run for 'VISIBLE_DELAY_MS', as the spinner of a lazy panel is. Until
// then the caller shows nothing in its place.
export function useDelayedPending(isPending: MaybeRefOrGetter<boolean>): Readonly<Ref<boolean>> {
    const pendingIsVisible = ref(false);
    const { start: startVisibleTimer, stop: stopVisibleTimer } = useTimeoutFn(
        () => {
            pendingIsVisible.value = true;
        },
        VISIBLE_DELAY_MS,
        { immediate: false }
    );

    // Each wait starts its own timer, so one that ends quickly never becomes visible.
    watch(
        () => toValue(isPending),
        (pending) => {
            pendingIsVisible.value = false;
            if (pending) startVisibleTimer();
            else stopVisibleTimer();
        },
        { immediate: true }
    );

    return readonly(pendingIsVisible);
}
