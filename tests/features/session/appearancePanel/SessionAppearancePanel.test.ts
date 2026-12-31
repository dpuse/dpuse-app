// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { appearance } from '@/state/appearance';
import SessionAppearancePanel from '@/features/session/appearancePanel/SessionAppearancePanel.vue';
import { AUTOMATIC_ID, formatLocaleId, localeId, selectedLanguageId, selectedRegionId } from '@/state/locale';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionAppearancePanel', () => {
    afterEach(() => {
        appearance.value = 'auto';
        selectedLanguageId.value = AUTOMATIC_ID;
        selectedRegionId.value = AUTOMATIC_ID;
    });

    it('opens on the appearance, and names it in the trail', () => {
        const wrapper = mountPanel();

        expect(wrapper.find('[data-region="AppearanceChooser"]').exists()).toBe(true);
        expect(wrapper.find('select').exists()).toBe(false);
        expect(wrapper.get('[data-region="TaskTrail"]').text()).toContain('Appearance');
    });

    it('changes the appearance', async () => {
        const wrapper = mountPanel();

        await findButton(wrapper, 'Dark').trigger('click');

        expect(appearance.value).toBe('dark');
        expect(findButton(wrapper, 'Dark').attributes('aria-pressed')).toBe('true');
    });

    it('changes the language and the region on their own page', async () => {
        const wrapper = mountPanel();
        await findButton(wrapper, 'Language and region').trigger('click');
        expect(wrapper.find('[data-region="AppearanceChooser"]').exists()).toBe(false);
        expect(wrapper.get('[data-region="TaskTrail"]').text()).toContain('Language and region');

        await findSelect(wrapper, 'Language').setValue('en');
        await findSelect(wrapper, 'Region').setValue('DE');

        expect(localeId.value).toBe('en');
        expect(formatLocaleId.value).toBe('en-DE');
        expect(wrapper.get('[data-region="RegionExample"]').text()).toContain('1.234.567,89');
    });

    it('shows a setting changed elsewhere, such as in the session menu', async () => {
        const wrapper = mountPanel();
        await findButton(wrapper, 'Language and region').trigger('click');

        selectedRegionId.value = 'GB';
        await wrapper.vm.$nextTick();

        expect(findSelect(wrapper, 'Region').element.value).toBe('GB');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function findButton(wrapper: VueWrapper, label: string): DOMWrapper<HTMLButtonElement> {
    const button = wrapper.findAll('button').find((candidate) => candidate.text() === label);
    if (!button) throw new Error(`No '${label}' button.`);
    return button;
}

function findSelect(wrapper: VueWrapper, label: string): DOMWrapper<HTMLSelectElement> {
    const selectLabel = wrapper.findAll('label').find((candidate) => candidate.text() === label);
    return wrapper.find<HTMLSelectElement>(`[id="${String(selectLabel?.attributes('for'))}"]`);
}

// Without the dialog's sidebar, the section's own sidebar items have nowhere to go, so they are drawn in place.
function mountPanel(): VueWrapper {
    return mount(SessionAppearancePanel, { global: { stubs: { ManageList: { template: '<div><slot /></div>' } } } });
}
