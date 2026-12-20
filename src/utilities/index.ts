// ── External Dependencies & Registrations
import { promiseTimeout } from '@vueuse/core';
import { type AsyncComponentLoader, type Component, type ComponentPublicInstance, defineAsyncComponent, defineComponent, h, ref, type VNode } from 'vue';

// ── Static Components
import ComponentLoadingSpinner from '@/components/ui/placeholder/ComponentLoadingSpinner.vue';
import LoadFailureNotice from '@/components/ui/error/LoadFailureNotice.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface LazyComponentOptions {
    // An overlay has no region of its own to show a load failure in, so its failure is shown as a modal. Dismissing
    // the modal calls 'onDismiss', which closes the overlay too.
    failureOwnsScreen?: { onDismiss: () => void };
    // False for overlays and layout parts, such as dialogs, menus and the pane splitter. The spinner takes up space in
    // the page, so it would appear where an overlay never does, or push apart the panes the splitter divides.
    hasPlaceholder?: boolean;
    simulation?: AsyncPanelSimulation;
}

// Development-only settings that slow or fail a load, because a fast local connection never shows the spinner or the
// failure display.
export interface AsyncPanelSimulation {
    delayMs?: number;
    failsToLoad?: boolean;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// How long a load runs before the spinner appears, so a fast load does not flash one. Exported so the router's lazy
// route components wait just as long.
export const VISIBLE_DELAY_MS = 150;

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Adds a call site's development-only simulation to a loader, so a slow or failing load can be tried. Outside
// development, or with no simulation, the loader is returned as it is.
export function addDevelopmentFaults<T>(loader: () => Promise<T>, name: string, simulation?: AsyncPanelSimulation): () => Promise<T> {
    if (!simulation || !import.meta.env.DEV) return loader;

    return async () => {
        const { delayMs = 0, failsToLoad = false } = simulation;
        if (delayMs > 0) await promiseTimeout(delayMs);
        if (failsToLoad) throw new Error(`Simulated ${name} load error.`);
        return loader();
    };
}

export function assertDefined<T>(value: T | null | undefined, message = 'Expected value to be defined.'): T {
    if (value == null) throw new Error(message);
    return value;
}

// Uses the loading and error options of 'defineAsyncComponent' rather than 'Suspense', which Vapor mode does not
// support. Vue passes the error component only the error, not a retry, so the retry is built here.
export function defineLazyComponent(loader: AsyncComponentLoader, name: string, options: LazyComponentOptions = {}): Component {
    const { failureOwnsScreen, hasPlaceholder = true, simulation } = options;

    // Vue forgets a failed load, so remounting the panel fetches it again. A retry bumps this counter, which is the
    // panel's key. It lives here because the failure display sits inside the panel being remounted.
    const attempt = ref(0);

    // A function rather than a component that extends 'LoadFailureNotice'. 'extends' would copy the template but not
    // 'setup', so the failure would be neither shown nor reported.
    const errorComponent = (failureProperties: { error: unknown }): VNode =>
        h(LoadFailureNotice, { ...failureProperties, name, onDismiss: failureOwnsScreen?.onDismiss, ownsScreen: failureOwnsScreen != null, retry: () => attempt.value++ });

    // 'delay' replaces Vue's default of 200ms, so every spinner in the app waits the same time. A failure is shown
    // even when no spinner is, because the user must always be told.
    const loadingComponent = hasPlaceholder ? ComponentLoadingSpinner : undefined;
    const asyncComponent = defineAsyncComponent({ loader: addDevelopmentFaults(loader, name, simulation), loadingComponent, delay: VISIBLE_DELAY_MS, errorComponent });

    // A wrapper, because a component cannot set its own key. Attributes are passed on by hand with fallthrough off,
    // so they reach the panel once rather than twice.
    return defineComponent({
        name: `${name}Host`,
        inheritAttrs: false,
        setup(_properties, { attrs, expose, slots }) {
            // Vue removes 'ref' before the wrapper sees it, so a caller's template ref lands on the wrapper. The
            // wrapper exposes the panel's instance, so the panel's 'defineExpose' is still reachable.
            const panel = ref<ComponentPublicInstance | null>(null);

            expose(
                new Proxy(
                    {},
                    {
                        get: (_target, key): unknown => (panel.value as unknown as Record<string | symbol, unknown> | null)?.[key],
                        has: (_target, key): boolean => panel.value != null && Reflect.has(panel.value, key)
                    }
                )
            );

            return () => h(asyncComponent, { ...attrs, key: attempt.value, ref: panel }, slots);
        }
    });
}

// Callers that arrive while a load is running share it, and a load that succeeded is kept. A failed load is dropped,
// because a rejected promise would hand the same failure to every retry.
export function shareLoad<T>(load: () => Promise<T>): () => Promise<T> {
    const state: { pendingLoad: Promise<T> | undefined } = { pendingLoad: undefined };
    return (): Promise<T> => {
        if (state.pendingLoad != null) return state.pendingLoad;
        const pendingLoad = load();
        state.pendingLoad = pendingLoad;
        void pendingLoad.catch(() => {
            state.pendingLoad = undefined;
        });
        return pendingLoad;
    };
}

// Opens a modal dialog without a keyboard focus ring on the control it focuses, when the user opened it with a pointer.
// Safari shows the ring on whatever 'showModal' focuses after a press or a tap, because a button it presses takes no
// focus and it treats focus moved from nowhere as the keyboard's. Chromium and Firefox show none. Focus stays on the
// same control, taken away and given back without the ring, because Safari keeps the ring on a control that only has
// focus set again. A dialog opened from the keyboard keeps its ring.
export function showModalDialog(dialogElement: HTMLDialogElement): void {
    const openerHasFocusRing = document.activeElement?.matches(':focus-visible') ?? false;
    dialogElement.showModal();
    const focusedElement = document.activeElement;
    if (openerHasFocusRing || !(focusedElement instanceof HTMLElement) || !focusedElement.matches(':focus-visible')) return;
    focusedElement.blur();
    focusedElement.focus({ focusVisible: false });
}
