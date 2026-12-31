// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';

// ── DPUse Framework
import type { EngineConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { engineConfig } from '@/state/configs';
import SessionAboutPanel from '@/features/session/aboutPanel/SessionAboutPanel.vue';
import { version } from '~/package.json';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PAGE_LOAD_TIMEOUT_MS = 4000; // The icons page reads every source file, which is slow on a busy machine.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionAboutPanel', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: 'dpuse-api', typeId: 'api', version: '1.0.171' })));
    });

    afterEach(() => {
        engineConfig.value = undefined;
        vi.unstubAllGlobals();
    });

    it('shows the version of the Workbench that is running, with what the Workbench is', () => {
        const wrapper = mountPanel();

        const workbench = wrapper.get('[data-about="workbench"]');
        expect(workbench.get('h3').text()).toBe('Workbench');
        expect(workbench.get('p').text()).toContain('The Workbench is the DPUse app you open in your browser.');
        expect(workbench.get('dd').text()).toBe(`v${version}`);
    });

    it('shows the engine’s version as unknown until the engine is announced, and then its version', async () => {
        const wrapper = mountPanel();
        const engine = wrapper.get('[data-about="engine"]');
        expect(engine.get('dd').text()).toBe('Unknown');

        engineConfig.value = { description: {}, icon: null, iconDark: null, id: 'dpuse-engine', typeId: 'engine', version: '1.0.333' } as unknown as EngineConfig;
        await flushPromises();

        expect(engine.get('p').text()).toContain('The engine is the part of DPUse that does the processing.');
        expect(engine.get('dd').text()).toBe('v1.0.333');
    });

    it('shows the API’s version as unknown until the API answers, and then its version', async () => {
        const wrapper = mountPanel();
        const api = wrapper.get('[data-about="api"]');
        expect(api.get('h3').text()).toBe('API');
        expect(api.get('p').text()).toContain('The API is the part of DPUse that runs on DPUse’s servers.');
        expect(api.get('dd').text()).toBe('Unknown');

        await flushPromises();

        expect(fetch).toHaveBeenCalledWith('https://api.dpuse.app/ping');
        expect(api.get('dd').text()).toBe('v1.0.171');
    });

    it('keeps the API’s version as unknown when the API cannot be reached', async () => {
        vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')));
        const wrapper = mountPanel();

        await flushPromises();

        expect(wrapper.get('[data-about="api"] dd').text()).toBe('Unknown');
    });

    it.each([
        ['workbench', 'WorkbenchLogo'],
        ['engine', 'EngineLogo'],
        ['api', 'APILogo']
    ])('shows the logo of the %s beside its heading, hidden from screen readers', (sectionId, logoRegion) => {
        const wrapper = mountPanel();

        const logo = wrapper.get(`[data-about="${sectionId}"] h3 [data-region="${logoRegion}"]`);
        expect(logo.attributes('aria-hidden')).toBe('true');
    });

    it.each([
        ['Logos and icons', 'IconsPanel'],
        ['Theme', 'ThemePanel']
    ])('opens the %s page in place of the summary, and names it in the trail', async (label, pageRegion) => {
        const wrapper = mountPanel(false);

        await wrapper
            .findAll('[data-region="ManageListItem"]')
            .find((item) => item.text() === label)
            ?.trigger('click');

        // The page is loaded the first time it is opened.
        await vi.waitFor(() => {
            expect(wrapper.find(`[data-region="${pageRegion}"]`).exists()).toBe(true);
        }, PAGE_LOAD_TIMEOUT_MS);
        expect(wrapper.find('[data-about="workbench"]').exists()).toBe(false);
        expect(wrapper.get('[data-region="TaskTrail"]').text()).toContain(label);
    });

    it('names its page in the trail', () => {
        const wrapper = mountPanel();

        expect(wrapper.get('[data-region="TaskTrail"]').text()).toContain('Summary');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Without the dialog's sidebar, so the section's own sidebar items have nowhere to go. They are left out, or drawn in
// place for a test that selects one. Each panel has a query client of its own, so one test's answer from the API is not
// cached for the next.
function mountPanel(listIsHidden = true): VueWrapper {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const stubs = { ManageList: listIsHidden ? true : { template: '<div><slot /></div>' } };
    return mount(SessionAboutPanel, { global: { plugins: [[VueQueryPlugin, { queryClient }]], stubs } });
}
