// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { sessionIsAuthenticated } from '@/state/session';
import { AUTOMATIC_ID, formatLocaleId, localeId, selectedLanguageId, selectedRegionId } from '@/state/locale';

// ── Static Components
import SessionMenu from '@/features/session/SessionMenu.vue';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/state/dialogs', (): object => ({ useDialogs: (): object => ({ openDialog: vi.fn() }) }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionMenu', () => {
    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = vi.fn();
    });

    afterEach(() => {
        selectedLanguageId.value = AUTOMATIC_ID;
        selectedRegionId.value = AUTOMATIC_ID;
        sessionIsAuthenticated.value = undefined;
    });

    it('starts language and region on automatic, naming what each stands for', () => {
        const wrapper = mount(SessionMenu);

        expect(findSelectedLabel(wrapper, 'Language')).toBe('Automatic: English (US)');
        expect(findSelectedLabel(wrapper, 'Region')).toBe('Automatic: United States');
    });

    it('changes the language, and stays open to show the region that follows it', async () => {
        const wrapper = mount(SessionMenu);

        await findSelect(wrapper, 'Language').setValue('es');

        expect(localeId.value).toBe('es');
        expect(wrapper.emitted('continue')).toBeUndefined();
    });

    it('changes the appearance, and stays open', async () => {
        const wrapper = mount(SessionMenu);

        await findButton(wrapper, 'Dark').trigger('click');
        expect(findButton(wrapper, 'Dark').attributes('aria-pressed')).toBe('true');

        await findButton(wrapper, 'System').trigger('click');
        expect(findButton(wrapper, 'System').attributes('aria-pressed')).toBe('true');
        expect(wrapper.emitted('continue')).toBeUndefined();
    });

    it('closes once it opens a dialog', async () => {
        const wrapper = mount(SessionMenu);

        await findButton(wrapper, 'Manage your data').trigger('click');
        await flushPromises();

        expect(wrapper.emitted('continue')).toHaveLength(1);
    });

    it('names the country of a chosen language as the automatic region', async () => {
        const wrapper = mount(SessionMenu);

        await findSelect(wrapper, 'Language').setValue('en');

        expect(findSelectedLabel(wrapper, 'Region')).toBe('Automatic: United Kingdom');
        expect(findRegionExample(wrapper)).toBe('31/12/2026 · 18:56 · 1,234,567.89');
    });

    it('changes the region without changing the language, and stays open to show its example', async () => {
        const wrapper = mount(SessionMenu);

        await findSelect(wrapper, 'Region').setValue('DE');

        expect(localeId.value).toBe('en-US');
        expect(formatLocaleId.value).toBe('en-DE');
        expect(wrapper.emitted('continue')).toBeUndefined();
    });

    it('shows how the chosen region writes a date, a time and a number', async () => {
        const wrapper = mount(SessionMenu);
        expect(findRegionExample(wrapper)).toBe('12/31/2026 · 6:56 PM · 1,234,567.89');

        await findSelect(wrapper, 'Region').setValue('GB');
        expect(findRegionExample(wrapper)).toBe('31/12/2026 · 18:56 · 1,234,567.89');

        await findSelect(wrapper, 'Region').setValue('DE');
        expect(findRegionExample(wrapper)).toBe('31/12/2026 · 18:56 · 1.234.567,89');
    });

    it('offers to manage the account only once the user has signed in', async () => {
        sessionIsAuthenticated.value = false;
        const wrapper = mount(SessionMenu);
        expect(findButton(wrapper, 'Manage your account').attributes('disabled')).toBeDefined();

        sessionIsAuthenticated.value = true;
        await flushPromises();
        expect(findButton(wrapper, 'Manage your account').attributes('disabled')).toBeUndefined();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function findButton(wrapper: VueWrapper, label: string): DOMWrapper<HTMLButtonElement> {
    const button = wrapper.findAll('button').find((candidate) => candidate.text() === label);
    if (!button) throw new Error(`No '${label}' button.`);
    return button;
}

// 'Intl' puts a narrow no-break space before 'PM', which is read here as a plain space.
function findRegionExample(wrapper: VueWrapper): string {
    return wrapper.get('[data-region="RegionExample"]').text().replaceAll(/\s/gu, ' ');
}

function findSelect(wrapper: VueWrapper, label: string): DOMWrapper<HTMLSelectElement> {
    const selectLabel = wrapper.findAll('label').find((candidate) => candidate.text() === label);
    return wrapper.find<HTMLSelectElement>(`[id="${String(selectLabel?.attributes('for'))}"]`);
}

function findSelectedLabel(wrapper: VueWrapper, label: string): string | undefined {
    return findSelect(wrapper, label).element.selectedOptions.item(0)?.textContent.trim();
}
