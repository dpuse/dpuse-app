// ── External Dependencies & Registrations
import { nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import Dialog from '@/components/ui/dialog/Dialog.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('Dialog', () => {
    it('opens on mount when it is mounted already open', () => {
        const wrapper = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<p>Body.</p>' } });

        expect(wrapper.find('dialog').element.hasAttribute('open')).toBe(true);
    });

    it('follows "isOpen" when the caller does control it', async () => {
        const wrapper = mount(Dialog, { attachTo: document.body, props: { isOpen: false }, slots: { default: '<p>Body.</p>' } });
        expect(wrapper.find('dialog').element.hasAttribute('open')).toBe(false);

        await wrapper.setProps({ isOpen: true });
        expect(wrapper.find('dialog').element.hasAttribute('open')).toBe(true);

        await wrapper.setProps({ isOpen: false });
        expect(wrapper.find('dialog').element.hasAttribute('open')).toBe(false);
    });

    // A screen reader announces a dialog by its name as it opens.
    it('is named after its title, and has no name of its own without one', () => {
        const titled = mount(Dialog, { attachTo: document.body, props: { isOpen: true, title: 'Add Files' }, slots: { default: '<p>Body.</p>' } });
        const untitled = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<p>Body.</p>' } });

        const titleId = titled.find('dialog').attributes('aria-labelledby');
        expect(titleId).toBeDefined();
        expect(titled.find(`[id="${titleId ?? ''}"]`).text()).toBe('Add Files');
        expect(untitled.find('dialog').attributes('aria-labelledby')).toBeUndefined();
    });

    // What dismissal means is the caller's; the frame only reports it. 'tests/state/dialogs.test.ts' covers the URL
    // side.
    it('emits "close" however the dialog was dismissed', () => {
        const wrapper = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<p>Body.</p>' } });

        (wrapper.find('dialog').element as HTMLDialogElement).close(); // As Escape and the close button both do.

        expect(wrapper.emitted('close')).toHaveLength(1);
    });

    it('lifts its ✕ off a body that scrolls under it, and not off one scrolled below a header row', async () => {
        const untitled = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<div class="body">Body.</div>' } });
        const titled = mount(Dialog, { attachTo: document.body, props: { isOpen: true, title: 'Title' }, slots: { default: '<div class="body">Body.</div>' } });

        await scrollBody(untitled);
        await scrollBody(titled);

        expect(untitled.get('[data-region="CloseButton"]').classes()).toContain('shadow-md');
        expect(titled.get('[data-region="CloseButton"]').classes()).not.toContain('shadow-md'); // Its body never reaches the ✕.
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// jsdom does not scroll, so the body is given a position and told it has moved.
async function scrollBody(wrapper: VueWrapper): Promise<void> {
    const bodyElement = wrapper.get('.body').element;
    Object.defineProperty(bodyElement, 'scrollTop', { value: 40 });
    bodyElement.dispatchEvent(new Event('scroll'));
    await nextTick();
}
