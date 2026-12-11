// ── External Dependencies & Registrations
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Ref, ref } from 'vue';

// ── Local Framework
import { appPaneSplitterIsVisible, assistantPaneIsOpen, assistantPaneIsVisible, assistantPaneWasOpened, currentAppPaneId } from '@/state/appPanes';
import { currentMainPaneId, libraryPaneIsVisible, libraryPaneIsWide, libraryPaneWasOpened, resetAppPanes } from '@/state/appPanes';
import { setPaneOpenState, studioPaneIsOpen, studioPaneIsVisible } from '@/state/appPanes';
import { viewportIsExtraWide, viewportIsWide } from '@/state/device';

// Every media query reads false in tests, so the viewport widths are refs each test can set.
vi.mock('@/state/device', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/state/device')>()),
    viewportIsExtraWide: ref(false),
    viewportIsWide: ref(false)
}));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const viewportIsExtraWideMock = viewportIsExtraWide as unknown as Ref<boolean>; // Writable, because the mock replaces it with a plain ref.
const viewportIsWideMock = viewportIsWide as unknown as Ref<boolean>; // Writable, because the mock replaces it with a plain ref.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The rules for two panes are covered by 'tests/composables/useSplitPanes.test.ts'. These check the app's main panes are
// wired to them and to the viewport, and how the library fits beside them.
describe('app panes', () => {
    beforeEach(() => {
        resetAppPanes();
        viewportIsExtraWideMock.value = false;
        viewportIsWideMock.value = false;
    });

    it('shows only the pane in front on a narrow display, and no splitter', () => {
        setPaneOpenState('studio', true);
        setPaneOpenState('assistant', true);

        expect(studioPaneIsOpen.value).toBe(true);
        expect(assistantPaneIsOpen.value).toBe(true);
        expect(currentAppPaneId.value).toBe('assistant'); // Opened last, so it is in front.
        expect(assistantPaneIsVisible.value).toBe(true);
        expect(studioPaneIsVisible.value).toBe(false);
        expect(appPaneSplitterIsVisible.value).toBe(false);
    });

    it('brings the other pane forward when the one in front closes, and keeps the closed one mounted', () => {
        setPaneOpenState('studio', true);
        setPaneOpenState('assistant', true);

        setPaneOpenState('assistant', false);

        expect(currentAppPaneId.value).toBe('studio');
        expect(studioPaneIsVisible.value).toBe(true);
        expect(assistantPaneWasOpened.value).toBe(true); // 'App.vue' keeps it mounted, so it keeps its state.
    });

    describe('library', () => {
        it('shows only the library on a narrow display once it opens, and a main pane again once one is asked for', () => {
            setPaneOpenState('studio', true);
            setPaneOpenState('assistant', true);

            setPaneOpenState('library', true);
            expect(currentAppPaneId.value).toBe('library');
            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value, libraryPaneIsVisible.value]).toStrictEqual([false, false, true]);

            setPaneOpenState('studio', true);
            expect(currentAppPaneId.value).toBe('studio');
            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value, libraryPaneIsVisible.value]).toStrictEqual([true, false, false]);
        });

        it('shows the library beside the main pane used last on a wide display', () => {
            viewportIsWideMock.value = true;
            setPaneOpenState('studio', true);
            setPaneOpenState('assistant', true);
            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value]).toStrictEqual([true, true]);

            setPaneOpenState('library', true);
            expect(currentMainPaneId.value).toBe('assistant'); // Opened last.
            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value, libraryPaneIsVisible.value]).toStrictEqual([false, true, true]);
            expect(appPaneSplitterIsVisible.value).toBe(false);

            currentAppPaneId.value = 'studio';
            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value, libraryPaneIsVisible.value]).toStrictEqual([true, false, true]);
        });

        it('shows all three panes on an extra wide display', () => {
            viewportIsWideMock.value = true;
            viewportIsExtraWideMock.value = true;
            setPaneOpenState('studio', true);
            setPaneOpenState('assistant', true);
            setPaneOpenState('library', true);

            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value, libraryPaneIsVisible.value]).toStrictEqual([true, true, true]);
            expect(appPaneSplitterIsVisible.value).toBe(true);
        });

        it('keeps the width the user chose while it is closed and opened again', () => {
            viewportIsWideMock.value = true;
            setPaneOpenState('studio', true);
            setPaneOpenState('library', true);
            expect(libraryPaneIsWide.value).toBe(false);

            libraryPaneIsWide.value = true;
            setPaneOpenState('library', false);
            setPaneOpenState('library', true);

            expect(libraryPaneIsWide.value).toBe(true);
        });

        it('gives both main panes their room back when it closes, and stays mounted', () => {
            viewportIsWideMock.value = true;
            setPaneOpenState('studio', true);
            setPaneOpenState('assistant', true);
            setPaneOpenState('library', true);

            setPaneOpenState('library', false);

            expect(currentAppPaneId.value).toBe('assistant');
            expect([studioPaneIsVisible.value, assistantPaneIsVisible.value, libraryPaneIsVisible.value]).toStrictEqual([true, true, false]);
            expect(libraryPaneWasOpened.value).toBe(true); // 'App.vue' keeps it mounted, so it keeps its state.
        });
    });
});
