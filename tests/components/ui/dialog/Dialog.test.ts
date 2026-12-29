// ── External Dependencies & Registrations
import { nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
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

    // A button that held the opening focus would show its keyboard focus ring at the next key press.
    it('takes the opening focus itself, not its ✕', () => {
        const wrapper = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<p>Body.</p>' } });

        expect(document.activeElement).toBe(wrapper.find('dialog').element);
    });

    // jsdom moves no focus as a dialog opens, so 'showModal' is stood in for to focus the field as a browser does.
    it('leaves the opening focus on a text field', () => {
        const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function focusField(this: HTMLDialogElement) {
            this.setAttribute('open', '');
            this.querySelector('input')?.focus();
        });
        const wrapper = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<input type="text" />' } });
        showModal.mockRestore();

        expect(document.activeElement).toBe(wrapper.find('input').element);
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

    // A header row may be the dialog's own or one its body draws, as the manage dialog's is, so the ✕ goes by where
    // the scrolled part is and not by whether the dialog has a title.
    it('lifts its ✕ off a body that scrolls under it, and not off one scrolled below a header row or beside the ✕', async () => {
        const under = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<div class="body">Body.</div>' } });
        const below = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<div class="body">Body.</div>' } });
        const beside = mount(Dialog, { attachTo: document.body, props: { isOpen: true }, slots: { default: '<div class="body">Body.</div>' } });

        await scrollBody(under, { right: 400, top: 0 });
        await scrollBody(below, { right: 400, top: 60 });
        await scrollBody(beside, { right: 200, top: 0 });

        expect(under.get('[data-region="CloseButton"]').classes()).toContain('shadow-md');
        expect(below.get('[data-region="CloseButton"]').classes()).not.toContain('shadow-md');
        expect(beside.get('[data-region="CloseButton"]').classes()).not.toContain('shadow-md');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// jsdom does not lay out or scroll, so the ✕ and the body are given their places, and the body is told it has moved.
async function scrollBody(wrapper: VueWrapper, bodyEdges: { right: number; top: number }): Promise<void> {
    const bodyElement = wrapper.get('.body').element;
    wrapper.get('[data-region="CloseButton"]').element.getBoundingClientRect = (): DOMRect => new DOMRect(352, 12, 36, 36);
    bodyElement.getBoundingClientRect = (): DOMRect => new DOMRect(0, bodyEdges.top, bodyEdges.right, 600);
    Object.defineProperty(bodyElement, 'scrollTop', { value: 40 });
    bodyElement.dispatchEvent(new Event('scroll'));
    await nextTick();
}
