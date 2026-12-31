// ── External Dependencies & Registrations
import type { Router } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import { sessionIsAuthenticated } from '@/state/session';
import SessionManageLayout from '@/features/session/SessionManageLayout.vue';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Each section is a text field, so a test can see whether what the user typed is still there.
vi.mock('@/features/session/aboutPanel/SessionAboutPanel.vue', () => ({ __esModule: true, default: { template: '<input data-section="about" />' } }));
vi.mock('@/features/session/accountPanel/SessionAccountPanel.vue', () => ({ __esModule: true, default: { template: '<input data-section="account" />' } }));
vi.mock('@/features/session/dataPanel/SessionDataPanel.vue', () => ({ __esModule: true, default: { template: '<input data-section="data" />' } }));
vi.mock('@/features/session/generalPanel/SessionGeneralPanel.vue', () => ({ __esModule: true, default: { template: '<input data-section="general" />' } }));
vi.mock('@/features/session/pluginsPanel/SessionPluginsPanel.vue', () => ({ __esModule: true, default: { template: '<input data-section="plugins" />' } }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionManageLayout', () => {
    afterEach(() => {
        sessionIsAuthenticated.value = undefined;
    });

    it('shows the section the URL names, and opens it in the sidebar', async () => {
        const { wrapper } = await mountLayout('?dlg=data');

        expect(findSectionButton(wrapper, 'Manage your data').attributes('aria-expanded')).toBe('true');
        expect(findSectionButton(wrapper, 'Manage your plugins').attributes('aria-expanded')).toBe('false');
        await vi.waitFor(() => {
            expect(wrapper.find('[data-section="data"]').exists()).toBe(true);
        });
    });

    it('changes only the section when another is opened, and keeps the rest of the URL', async () => {
        const { router, wrapper } = await mountLayout('?dlg=data&studio=1');
        const sidebar = wrapper.find('nav').element;

        await openSection(wrapper, 'Manage your plugins', 'plugins');

        expect(router.currentRoute.value.query).toEqual({ dlg: 'plugins', studio: '1' });
        expect(wrapper.find('nav').element).toBe(sidebar);
        expect(wrapper.find('[data-section="data"]').exists()).toBe(false);
    });

    it('keeps the user’s place in a section they leave and come back to', async () => {
        const { wrapper } = await mountLayout('?dlg=data');
        await vi.waitFor(() => {
            expect(wrapper.find('[data-section="data"]').exists()).toBe(true);
        });
        await wrapper.find('[data-section="data"]').setValue('kept');

        await openSection(wrapper, 'Manage your plugins', 'plugins');
        await openSection(wrapper, 'Manage your data', 'data');

        expect(wrapper.find<HTMLInputElement>('[data-section="data"]').element.value).toBe('kept');
    });

    it('lists the sections in order, from General settings to About DPUse', async () => {
        const { wrapper } = await mountLayout('?dlg=about');

        expect(wrapper.findAll('nav h3 button').map((button) => button.text())).toEqual([
            'General settings',
            'Manage your account',
            'Manage your data',
            'Manage your plugins',
            'About DPUse'
        ]);
        expect(findSectionButton(wrapper, 'About DPUse').attributes('aria-expanded')).toBe('true');
        await vi.waitFor(() => {
            expect(wrapper.find('[data-section="about"]').exists()).toBe(true);
        });
    });

    it('opens a section with a single page from its name, with no items to unfold', async () => {
        const { router, wrapper } = await mountLayout('?dlg=data');
        const button = findSectionButton(wrapper, 'General settings');
        expect(button.attributes('aria-expanded')).toBeUndefined();
        expect(button.attributes('aria-current')).toBeUndefined();
        expect(wrapper.find('#manage-list-general').exists()).toBe(false);

        await openSection(wrapper, 'General settings', 'general');

        expect(router.currentRoute.value.query).toEqual({ dlg: 'general' });
        expect(findSectionButton(wrapper, 'General settings').attributes('aria-current')).toBe('true');
        expect(findSectionButton(wrapper, 'Manage your data').attributes('aria-expanded')).toBe('false');
    });

    it('leads the sidebar’s title with the Workspace logo, which screen readers skip', async () => {
        const { wrapper } = await mountLayout('?dlg=data');

        const title = wrapper.get('h2');
        expect(title.text()).toBe('Workspace');
        expect(title.get('[data-region="WorkspaceLogo"]').attributes('aria-hidden')).toBe('true');
    });

    it('disables the account section for a guest, who has no account', async () => {
        sessionIsAuthenticated.value = false;
        const { wrapper } = await mountLayout('?dlg=data');

        expect(findSectionButton(wrapper, 'Manage your account').attributes('disabled')).toBeDefined();
        expect(findSectionButton(wrapper, 'General settings').attributes('disabled')).toBeUndefined();
        expect(findSectionButton(wrapper, 'Manage your plugins').attributes('disabled')).toBeUndefined();
    });

    it('draws the line under the sidebar’s title only while its sections are scrolled', async () => {
        const { wrapper } = await mountLayout('?dlg=data');
        const title = wrapper.get('h2');
        expect(title.classes()).toContain('border-transparent');

        // jsdom does not scroll, so the scrolling element is told it has moved.
        const scrollElement = wrapper.get('nav').element.parentElement?.parentElement;
        if (!scrollElement) throw new Error('No scrolling element.');
        scrollElement.scrollTop = 40;
        scrollElement.dispatchEvent(new Event('scroll'));

        await vi.waitFor(() => {
            expect(title.classes()).toContain('border-separator');
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function mountLayout(query: string): Promise<{ router: Router; wrapper: VueWrapper }> {
    const router = await buildMemoryRouter(query);
    const wrapper = mount(SessionManageLayout, { global: { plugins: [router] } });
    await flushPromises();
    return { router, wrapper };
}

// Waits for the section, because each is loaded the first time it is opened.
async function openSection(wrapper: VueWrapper, label: string, sectionId: string): Promise<void> {
    await findSectionButton(wrapper, label).trigger('click');
    await vi.waitFor(() => {
        expect(wrapper.find(`[data-section="${sectionId}"]`).exists()).toBe(true);
    });
}

function findSectionButton(wrapper: VueWrapper, label: string): ReturnType<VueWrapper['find']> {
    const sectionButton = wrapper.findAll('nav h3 button').find((button) => button.text() === label);
    if (!sectionButton) throw new Error(`No '${label}' section.`);
    return sectionButton;
}
