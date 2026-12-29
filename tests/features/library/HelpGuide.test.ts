// ── External Dependencies & Registrations
import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import HelpGuide from '@/features/library/HelpGuide.vue';
import LibraryDocumentDialog from '@/features/library/LibraryDocumentDialog.vue';
import { assistantReturn, clearAssistantReturn, pendingAssistantQuestion } from '@/state/assistantHandoff';
import { resetAppPanes, setPaneOpenState } from '@/state/appPanes';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('HelpGuide', () => {
    beforeEach(() => {
        resetAppPanes();
        setPaneOpenState('studio', true);
        clearAssistantReturn();
        pendingAssistantQuestion.value = undefined;
    });

    it('stays on the page while closed, hidden, so its button can always name it', async () => {
        const wrapper = await mountGuide(false);
        const guide = wrapper.find('[data-region="HelpGuide"]');

        expect(guide.attributes('id')).toBe('guide');
        expect((guide.element as HTMLElement).style.display).toBe('none');

        await wrapper.setProps({ isExpanded: true });

        expect((guide.element as HTMLElement).style.display).toBe('');
        expect(guide.text()).toContain('What the bars mean.');
    });

    it('opens its library page over the screen, at its heading, and closes back to the guide', async () => {
        const wrapper = await mountGuide(true);
        expect(wrapper.findComponent(LibraryDocumentDialog).exists()).toBe(false);

        await wrapper.find('[data-page-button]').trigger('click');

        expect(wrapper.find('[data-page-button]').text()).toBe('Read the full guide');
        expect(wrapper.findComponent(LibraryDocumentDialog).props()).toStrictEqual({ anchor: 'review-your-activity', slug: 'settings/manage-data' });

        wrapper.findComponent(LibraryDocumentDialog).vm.$emit('close');
        await flushPromises();

        expect(wrapper.findComponent(LibraryDocumentDialog).exists()).toBe(false);
    });

    it('has no Assistant button unless the screen gives a question', async () => {
        const wrapper = await mountGuide(true);

        expect(wrapper.find('[data-assistant-button]').exists()).toBe(false);
    });

    it('hands its question to the Assistant, with the screen to come back to', async () => {
        const wrapper = await mountGuide(true, { assistantQuestion: 'Explain my results.', screenLabel: 'Interface performance' });

        expect(wrapper.find('[data-assistant-button]').text()).toBe('Ask the Assistant');

        await wrapper.find('[data-assistant-button]').trigger('click');
        await flushPromises();

        expect(pendingAssistantQuestion.value).toBe('Explain my results.');
        expect(assistantReturn.value).toMatchObject({ dialogId: 'data', label: 'Interface performance' });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The library page is fetched from the website, so the dialog that shows it stands in as a plain element.
async function mountGuide(isExpanded: boolean, assistantProperties: { assistantQuestion?: string; screenLabel?: string } = {}): Promise<VueWrapper> {
    const router = await buildMemoryRouter('?dlg=data');
    return mount(HelpGuide, {
        global: { plugins: [router], stubs: { LibraryDocumentDialog: true } },
        props: { id: 'guide', isExpanded, pageAnchor: 'review-your-activity', pageSlug: 'settings/manage-data', ...assistantProperties },
        slots: { default: '<p>What the bars mean.</p>' }
    });
}
