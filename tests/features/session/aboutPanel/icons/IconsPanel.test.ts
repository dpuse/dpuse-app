// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

// ── DPUse Framework
import type { ConnectorConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { connectorConfigs } from '@/state/configs';
import IconsPanel from '@/features/session/aboutPanel/icons/IconsPanel.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('IconsPanel', () => {
    afterEach(() => {
        connectorConfigs.value = [];
    });

    it('draws every icon it lists', () => {
        const wrapper = mount(IconsPanel);

        const undrawnLabels = wrapper
            .findAll('li')
            .filter((item) => !item.find('svg, img').exists())
            .map((item) => item.text());
        expect(undrawnLabels).toEqual([]);
        expect(wrapper.get('[data-icon-group="lucide"]').findAll('li').length).toBeGreaterThan(0);
    });

    it('shows how many icons a group has in brackets after its title', () => {
        const wrapper = mount(IconsPanel);

        const logos = wrapper.get('[data-icon-group="logos"]');
        expect(logos.get('h3').text()).toBe(`Logos (${String(logos.findAll('li').length)})`);
    });

    it('lists DPUse’s own logos apart from those of the sign-in providers', () => {
        const wrapper = mount(IconsPanel);

        const logos = wrapper.get('[data-icon-group="logos"]');
        expect(logos.find('[data-region="WorkspaceLogo"]').exists()).toBe(true);
        expect(logos.find('[data-region="GitHubLogo"]').exists()).toBe(false);
        expect(wrapper.get('[data-icon-group="signIn"]').find('[data-region="GitHubLogo"]').exists()).toBe(true);
    });

    it('says what a Lucide icon is used for under its name', () => {
        const wrapper = mount(IconsPanel);

        const saveIcon = wrapper
            .get('[data-icon-group="lucide"]')
            .findAll('li')
            .find((item) => item.get('span').text() === 'save');
        expect(saveIcon?.findAll('span').map((label) => label.text())).toEqual(['save', 'Save changes']);
    });

    it('adds the connectors when they arrive, by name alone', async () => {
        const wrapper = mount(IconsPanel);
        const connectors = wrapper.get('[data-icon-group="connectors"]');
        expect(connectors.findAll('li')).toHaveLength(0);

        const usage = { label: { en: 'Source' } }; // A connector's own usage is not text for this page.
        connectorConfigs.value = [
            { description: {}, icon: '<svg />', iconDark: null, id: 'dropbox', label: { en: 'Dropbox' }, typeId: 'connector', usage } as unknown as ConnectorConfig
        ];
        await wrapper.vm.$nextTick();

        expect(connectors.get('li').text()).toBe('Dropbox');
    });
});
