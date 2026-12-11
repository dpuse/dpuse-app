// ── External Dependencies & Registrations
import { computed, type ComputedRef, type Ref, ref, type WritableComputedRef } from 'vue';
import { useLocalStorage, useMediaQuery } from '@vueuse/core';

// ── Local Framework
import { useSplitPanes } from '@/composables/useSplitPanes';
import { viewportIsExtraWide, viewportIsWide } from '@/state/device';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type AppPaneId = 'assistant' | 'library' | 'studio';
export type MainPaneId = 'assistant' | 'studio';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LIBRARY_PANE_IS_WIDE_KEY = 'dpuse-libraryPaneIsWide';
export const LIBRARY_PANE_NARROW_WIDTH_PX = 400;
export const LIBRARY_PANE_WIDE_WIDTH_PX = 640; // About where a library page reaches its widest line, so a wider pane would only add margin.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Library ─ A side panel docked beside the main panes, which opens and closes without closing either of them.
const libraryPaneIsOpenState = ref(false);
const libraryPaneWasOpenedState = ref(false);
const libraryPaneIsInFront = ref(false); // The library is where the user last worked. Decides what a narrow display shows.
export const libraryPaneIsWide: Ref<boolean> = useLocalStorage(LIBRARY_PANE_IS_WIDE_KEY, false); // Which of its two widths the library takes beside a main pane.

// ── Main Panes ─ The studio and the assistant share the width the library leaves. An open library takes the room of
// one pane, so only an extra wide display shows both beside it. A wide display then shows the one used last.
const mainPanesFitSideBySide = computed(() => viewportIsWide.value && (!libraryPaneIsOpenState.value || viewportIsExtraWide.value));
const mainPanes = useSplitPanes<MainPaneId>(['studio', 'assistant'], { containerIsWide: mainPanesFitSideBySide, initialPaneId: 'studio' });

// The main pane used last. 'App.vue' moves it whenever a pointer, a scroll or focus lands in the studio or the
// assistant, even when both show, so a display that narrows keeps that pane.
export const currentMainPaneId: Ref<MainPaneId> = mainPanes.currentPaneId;

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// A narrow display shows one pane at a time, so a library in front hides both main panes.
const libraryPaneCoversMainPanes = computed(() => !viewportIsWide.value && libraryPaneIsOpenState.value && libraryPaneIsInFront.value);

// The pane the user last worked in, out of all three. Setting a main pane also makes it the main pane used last.
export const currentAppPaneId: WritableComputedRef<AppPaneId> = computed({
    get: () => (libraryPaneIsOpenState.value && libraryPaneIsInFront.value ? 'library' : mainPanes.currentPaneId.value),
    set: (paneId) => {
        libraryPaneIsInFront.value = paneId === 'library';
        if (paneId !== 'library') mainPanes.currentPaneId.value = paneId;
    }
});

export const studioPaneIsOpen: ComputedRef<boolean> = computed(() => mainPanes.isPaneOpen('studio'));
export const studioPaneWasOpened: ComputedRef<boolean> = computed(() => mainPanes.wasPaneOpened('studio')); // Never clears, so 'App.vue' keeps the pane mounted once opened.
export const assistantPaneIsOpen: ComputedRef<boolean> = computed(() => mainPanes.isPaneOpen('assistant'));
export const assistantPaneWasOpened: ComputedRef<boolean> = computed(() => mainPanes.wasPaneOpened('assistant')); // Never clears, so 'App.vue' keeps the pane mounted once opened.
export const libraryPaneIsOpen: ComputedRef<boolean> = computed(() => libraryPaneIsOpenState.value);
export const libraryPaneWasOpened: ComputedRef<boolean> = computed(() => libraryPaneWasOpenedState.value); // Never clears, so 'App.vue' keeps the pane mounted once opened.

// An extra wide display shows every open pane. A wide one shows the library beside one main pane, or both main panes
// without it. A narrow one shows only the pane in front, 'currentAppPaneId'.
export const studioPaneIsVisible: ComputedRef<boolean> = computed(() => mainPanes.isPaneVisible('studio') && !libraryPaneCoversMainPanes.value);
export const appPaneSplitterIsVisible: ComputedRef<boolean> = mainPanes.splitterIsVisible;
export const assistantPaneIsVisible: ComputedRef<boolean> = computed(() => mainPanes.isPaneVisible('assistant') && !libraryPaneCoversMainPanes.value);
export const libraryPaneIsVisible: ComputedRef<boolean> = computed(() => libraryPaneIsOpenState.value && (viewportIsWide.value || libraryPaneIsInFront.value));
// A wide library takes at most half the screen, which is no wider than the narrow width until the screen is twice it.
export const libraryPaneWidthCanChange: ComputedRef<boolean> = useMediaQuery(`(min-width: ${String(LIBRARY_PANE_NARROW_WIDTH_PX * 2 + 1)}px)`);

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The only way a pane is opened or closed. Opening a pane puts it in front. Closing a main pane leaves the other main
// pane in front, and closing the library leaves the main pane used last.
export function setPaneOpenState(paneId: AppPaneId, isOpen: boolean): void {
    if (paneId === 'library') {
        libraryPaneIsOpenState.value = isOpen;
        if (isOpen) libraryPaneWasOpenedState.value = true;
        libraryPaneIsInFront.value = isOpen;
        return;
    }

    mainPanes.setPaneOpenState(paneId, isOpen);
    if (isOpen) libraryPaneIsInFront.value = false;
}

// For tests only. The panes are held once for the whole app, so without this one test's open panes carry into the next.
export function resetAppPanes(): void {
    mainPanes.resetPanes();
    libraryPaneIsOpenState.value = false;
    libraryPaneWasOpenedState.value = false;
    libraryPaneIsInFront.value = false;
    libraryPaneIsWide.value = false;
}
