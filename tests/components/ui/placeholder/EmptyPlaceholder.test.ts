// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import EmptyPlaceholder from '@/components/ui/placeholder/EmptyPlaceholder.vue';
import { t } from '@/state/locale';
import { TEXT } from '@/components/ui/placeholder/EmptyPlaceholder_.json';

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DESCRIPTION = 'Get started by establishing a new data view.';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('empty placeholder', () => {
    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
    });

    it('says which items there are none of, in a heading', () => {
        const wrapper = mountPlaceholder();

        expect(wrapper.get('h2').text()).toBe(t(TEXT, 'empty.title', { label: 'data views' }));
    });

    it('shows the description as it is given, because the verb differs by item', () => {
        const wrapper = mountPlaceholder();

        expect(wrapper.get('p').text()).toBe(DESCRIPTION);
    });

    it('names its button for the item, and asks for a new one when the button is clicked', async () => {
        const wrapper = mountPlaceholder();
        const button = wrapper.get('button');

        expect(button.text()).toBe(t(TEXT, 'create.label', { label: 'Data View' }));

        await button.trigger('click');

        expect(wrapper.emitted('add')).toHaveLength(1);
    });

    it('hides its icons from screen readers, because the heading and the button already say what they show', () => {
        const wrapper = mountPlaceholder();
        const icons = wrapper.findAll('svg');

        expect(icons.length).toBeGreaterThan(0);
        expect(icons.every((icon) => icon.attributes('aria-hidden') === 'true')).toBe(true);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountPlaceholder(): VueWrapper {
    const wrapper = mount(EmptyPlaceholder, { props: { actionItemLabel: 'Data View', description: DESCRIPTION, messageItemLabel: 'data views' } });
    wrappers.push(wrapper);
    return wrapper;
}
