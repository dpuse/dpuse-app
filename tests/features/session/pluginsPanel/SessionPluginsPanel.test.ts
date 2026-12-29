// ── External Dependencies & Registrations
import { defineComponent } from 'vue';
import type { Router } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import SessionPluginsPanel from '@/features/session/pluginsPanel/SessionPluginsPanel.vue';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Shows the panel as the dialog frame does, so a test can close it while the app and its router carry on.
const PanelHost = defineComponent({
    components: { SessionPluginsPanel },
    props: { isOpen: { default: true, type: Boolean } },
    template: '<SessionPluginsPanel v-if="isOpen" />'
});

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionPluginsPanel', () => {
    it('opens on the tab the URL names, and shows that tab’s panel', async () => {
        const { wrapper } = await mountPanel('?dlg=plugins&plg=contexts/default');

        expect(wrapper.find('[data-region="ManageListItem"][aria-current="true"]').text()).toBe('Contexts');
        expect(wrapper.get('[data-region="TaskTrail"]').text()).toContain('Contexts');
        expect(wrapper.find('context-list-stub').exists()).toBe(true);
        expect(wrapper.find('plugin-list-stub').exists()).toBe(false);
    });

    it('opens on the home tab when the URL names no tab', async () => {
        const { wrapper } = await mountPanel('?dlg=plugins');

        expect(wrapper.find('[data-region="ManageListItem"][aria-current="true"]').text()).toBe('Overview');
        expect(wrapper.find('plugins-home-stub').exists()).toBe(true);
    });

    it('shows a tab as a button, and keeps the tab in the URL when one is selected', async () => {
        const { router, wrapper } = await mountPanel('?dlg=plugins&plg=contexts/default');

        const tab = findTab(wrapper, 'Connectors');
        expect(tab.element).toBeInstanceOf(HTMLButtonElement);
        await tab.trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.query).toEqual({ dlg: 'plugins', plg: 'connectors' });
        expect(wrapper.find('plugin-list-stub').exists()).toBe(true);
    });

    it('clears the selection when the current tab is selected again', async () => {
        const { router, wrapper } = await mountPanel('?dlg=plugins&plg=contexts/default/hr');

        await findTab(wrapper, 'Contexts').trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.query.plg).toBe('contexts');
    });

    it('takes the tab and selection out of the URL when the dialog closes', async () => {
        const { router, wrapper } = await mountPanel('?dlg=plugins&plg=contexts/default&studio=1');

        await wrapper.setProps({ isOpen: false });
        await flushPromises();

        expect(router.currentRoute.value.query).toEqual({ dlg: 'plugins', studio: '1' }); // 'dlg' is the dialog frame's to remove.
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The tab panels are stubbed, because each has its own data to load and this panel only chooses between them.
async function mountPanel(query: string): Promise<{ router: Router; wrapper: VueWrapper }> {
    const router = await buildMemoryRouter(query);
    const wrapper = mount(PanelHost, { global: { plugins: [router], stubs: { ContextList: true, PluginList: true, PluginsHome: true, teleport: true } } });
    await flushPromises();
    return { router, wrapper };
}

function findTab(wrapper: VueWrapper, label: string): ReturnType<VueWrapper['find']> {
    const tab = wrapper.findAll('[data-region="ManageListItem"]').find((candidate) => candidate.text() === label);
    if (tab === undefined) throw new Error(`No tab reads '${label}'.`);
    return tab;
}
