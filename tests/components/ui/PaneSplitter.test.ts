// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import PaneSplitter from '@/components/ui/PaneSplitter.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const KEYBOARD_FOCUS_CLASS = 'focus-visible:bg-focus-ring';
const POINTER_FOCUS_CLASS = 'focus-visible:bg-separator';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('PaneSplitter', () => {
    it('shows keyboard focus with the strong fill', () => {
        const separator = mountSeparator();

        expect(separator.classes()).toContain(KEYBOARD_FOCUS_CLASS);
        expect(separator.classes()).not.toContain(POINTER_FOCUS_CLASS);
    });

    // A press focuses the splitter from code, which a browser treats as keyboard focus.
    it('keeps the light fill for focus given by a press', async () => {
        const separator = mountSeparator();

        await separator.trigger('pointerdown', { pointerId: 1 });

        expect(separator.classes()).toContain(POINTER_FOCUS_CLASS);
        expect(separator.classes()).not.toContain(KEYBOARD_FOCUS_CLASS);
    });

    it('shows keyboard focus again once a key is pressed or focus leaves', async () => {
        const separator = mountSeparator();

        await separator.trigger('pointerdown', { pointerId: 1 });
        await separator.trigger('keydown', { key: 'ArrowLeft' });
        expect(separator.classes()).toContain(KEYBOARD_FOCUS_CLASS);

        await separator.trigger('pointerdown', { pointerId: 1 });
        await separator.trigger('blur');
        expect(separator.classes()).toContain(KEYBOARD_FOCUS_CLASS);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// jsdom has no pointer capture, which a press on the splitter takes.
function mountSeparator(): ReturnType<VueWrapper['get']> {
    const separator = mount(PaneSplitter, { attachTo: document.body }).get('[role="separator"]');
    separator.element.setPointerCapture = (): void => undefined;
    return separator;
}
