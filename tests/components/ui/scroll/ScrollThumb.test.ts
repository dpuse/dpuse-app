// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ScrollThumb from '@/components/ui/scroll/ScrollThumb.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CLIENT_SIZE = 400;
const SCROLL_SIZE = 1000; // Leaves 600px to scroll.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

enableAutoUnmount(afterEach);

describe('ScrollThumb', () => {
    it.each([
        ['ArrowDown', 200, 240],
        ['ArrowUp', 200, 160],
        ['PageDown', 200, 550],
        ['PageUp', 400, 50],
        ['Home', 200, 0],
        ['End', 200, 600],
        ['ArrowDown', 590, 600],
        ['ArrowUp', 10, 0]
    ])('scrolls down the page when %s is pressed at %i', async (key, startOffset, endOffset) => {
        const { scrollElement, wrapper } = await mountThumb('vertical');
        scrollElement.scrollTop = startOffset;

        const keyboardEvent = pressKey(wrapper, { key });

        expect(scrollElement.scrollTop).toBe(endOffset);
        expect(keyboardEvent.defaultPrevented).toBe(true);
    });

    it.each([
        ['ArrowRight', 240],
        ['ArrowLeft', 160]
    ])('scrolls across the page when %s is pressed on the horizontal bar', async (key, endOffset) => {
        const { scrollElement, wrapper } = await mountThumb('horizontal');
        scrollElement.scrollLeft = 200;

        pressKey(wrapper, { key });

        expect(scrollElement.scrollLeft).toBe(endOffset);
    });

    it.each([
        ['a key that does not scroll', { key: 'Tab' }],
        ['an arrow for the other direction', { key: 'ArrowLeft' }],
        ['a browser shortcut', { key: 'ArrowDown', metaKey: true }]
    ])('leaves %s to the browser', async (_, init) => {
        const { scrollElement, wrapper } = await mountThumb('vertical');
        scrollElement.scrollTop = 200;

        const keyboardEvent = pressKey(wrapper, init);

        expect(scrollElement.scrollTop).toBe(200);
        expect(keyboardEvent.defaultPrevented).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// jsdom lays nothing out, so the element is given its sizes.
async function mountThumb(orientation: 'horizontal' | 'vertical'): Promise<{ scrollElement: HTMLElement; wrapper: VueWrapper }> {
    const scrollElement = document.createElement('div');
    Object.defineProperties(scrollElement, {
        clientHeight: { value: CLIENT_SIZE },
        clientWidth: { value: CLIENT_SIZE },
        scrollHeight: { value: SCROLL_SIZE },
        scrollWidth: { value: SCROLL_SIZE }
    });
    const wrapper = mount(ScrollThumb, { props: { orientation, scrollElement } });
    await wrapper.vm.$nextTick();
    return { scrollElement, wrapper };
}

function pressKey(wrapper: VueWrapper, init: KeyboardEventInit): KeyboardEvent {
    const keyboardEvent = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
    wrapper.get('[role="scrollbar"]').element.dispatchEvent(keyboardEvent);
    return keyboardEvent;
}
