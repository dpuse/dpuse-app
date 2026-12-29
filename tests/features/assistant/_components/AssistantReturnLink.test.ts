// ── External Dependencies & Registrations
import type { Router } from 'vue-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import AssistantReturnLink from '@/features/assistant/_components/AssistantReturnLink.vue';
import { buildMemoryRouter } from '~/tests/support/router';
import { askAssistant, assistantReturn, clearAssistantReturn } from '@/state/assistantHandoff';
import { resetAppPanes, setPaneOpenState } from '@/state/appPanes';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('AssistantReturnLink', () => {
    beforeEach(() => {
        resetAppPanes();
        setPaneOpenState('studio', true);
        clearAssistantReturn();
    });

    it('shows nothing until a dialog has handed a question to the Assistant', async () => {
        const { wrapper } = await mountLink('');

        expect(wrapper.find('[data-region="AssistantReturnLink"]').exists()).toBe(false);
    });

    it('names the screen the question came from and reopens its dialog', async () => {
        const { router, wrapper } = await mountLink('?dlg=data');
        askAssistant(router, 'Explain my results.', 'Interface performance');
        await flushPromises();

        expect(wrapper.find('button').text()).toBe('Back to Interface performance');

        await wrapper.find('button').trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.query.dlg).toBe('data');
        expect(wrapper.find('[data-region="AssistantReturnLink"]').exists()).toBe(false);
    });

    it('goes when the user opens a dialog another way', async () => {
        const { router, wrapper } = await mountLink('?dlg=data');
        askAssistant(router, 'Explain my results.', 'Interface performance');
        await flushPromises();

        await router.replace('/?dlg=account');
        await flushPromises();

        expect(assistantReturn.value).toBeUndefined();
        expect(wrapper.find('[data-region="AssistantReturnLink"]').exists()).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function mountLink(query: string): Promise<{ router: Router; wrapper: VueWrapper }> {
    const router = await buildMemoryRouter(query);
    return { router, wrapper: mount(AssistantReturnLink, { global: { plugins: [router] } }) };
}
