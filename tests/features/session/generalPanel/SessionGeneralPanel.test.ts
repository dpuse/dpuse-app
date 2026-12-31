// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { appearance } from '@/state/appearance';
import SessionGeneralPanel from '@/features/session/generalPanel/SessionGeneralPanel.vue';
import { AUTOMATIC_ID, formatLocaleId, localeId, selectedLanguageId, selectedRegionId } from '@/state/locale';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionGeneralPanel', () => {
    afterEach(() => {
        appearance.value = 'auto';
        selectedLanguageId.value = AUTOMATIC_ID;
        selectedRegionId.value = AUTOMATIC_ID;
    });

    it('shows every setting on one page, and names it in the trail', () => {
        const wrapper = mountPanel();

        expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual(['Appearance', 'Language and region']);
        expect(wrapper.get('[data-region="TaskTrail"]').text()).toContain('Appearance and language');
    });

    it('changes the appearance', async () => {
        const wrapper = mountPanel();

        await findDarkButton(wrapper).trigger('click');

        expect(appearance.value).toBe('dark');
        expect(findDarkButton(wrapper).attributes('aria-pressed')).toBe('true');
    });

    it('changes the language and the region', async () => {
        const wrapper = mountPanel();

        await findSelect(wrapper, 'Language').setValue('en');
        await findSelect(wrapper, 'Region').setValue('DE');

        expect(localeId.value).toBe('en');
        expect(formatLocaleId.value).toBe('en-DE');
        expect(wrapper.get('[data-region="RegionExample"]').text()).toContain('1.234.567,89');
    });

    it('shows a setting changed elsewhere, such as in the session menu', async () => {
        const wrapper = mountPanel();

        selectedRegionId.value = 'GB';
        await wrapper.vm.$nextTick();

        expect(findSelect(wrapper, 'Region').element.value).toBe('GB');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function findDarkButton(wrapper: VueWrapper): DOMWrapper<HTMLButtonElement> {
    const button = wrapper.findAll('button').find((candidate) => candidate.text() === 'Dark');
    if (!button) throw new Error("No 'Dark' button.");
    return button;
}

function findSelect(wrapper: VueWrapper, label: string): DOMWrapper<HTMLSelectElement> {
    const selectLabel = wrapper.findAll('label').find((candidate) => candidate.text() === label);
    return wrapper.find<HTMLSelectElement>(`[id="${String(selectLabel?.attributes('for'))}"]`);
}

function mountPanel(): VueWrapper {
    return mount(SessionGeneralPanel);
}
