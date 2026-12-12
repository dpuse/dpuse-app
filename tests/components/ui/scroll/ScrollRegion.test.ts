// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, type VNode } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ScrollRegion from '@/components/ui/scroll/ScrollRegion.vue';
import StudioDocumentSection from '@/features/studio/_components/StudioDocumentSection.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const Host = defineComponent({
    props: { isExpandable: Boolean },
    setup(properties) {
        return (): VNode => h(ScrollRegion, { isExpandable: properties.isExpandable, label: 'Columns' }, { default: renderTable });
    }
});

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('ScrollRegion', () => {
    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        vi.restoreAllMocks();
    });

    it('has no expand button unless it is asked for', () => {
        expect(mountRegion(false).find('[data-region="ScrollRegionExpand"]').exists()).toBe(false);
    });

    it('disables the expand button while all the content is in view', async () => {
        const button = mountRegion(true).get('[data-region="ScrollRegionExpand"]');
        await nextTick(); // The region measures its content once mounted.

        expect(button.attributes('aria-label')).toBe('Show Columns in a dialog');
        expect(button.attributes('disabled')).toBeDefined();
    });

    it('puts the expand button on the row of the section heading around it', async () => {
        const wrapper = mount(StudioDocumentSection, { attachTo: document.body, props: { title: 'Columns' }, slots: { default: () => h(Host, { isExpandable: true }) } });
        wrappers.push(wrapper);
        await nextTick(); // The button moves once the heading row is on the page.

        expect(wrapper.get('h2').element.parentElement?.parentElement?.querySelector('[data-region="ScrollRegionExpand"]')).not.toBeNull();
        expect(wrapper.get('[data-region="ScrollRegion"]').find('[data-region="ScrollRegionExpand"]').exists()).toBe(false);
    });

    it('shows content wider than its space in a dialog, and takes it away when the dialog closes', async () => {
        vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900);
        const wrapper = mountRegion(true);
        const button = wrapper.get('[data-region="ScrollRegionExpand"]');
        expect(button.attributes('disabled')).toBeUndefined();

        await button.trigger('click');
        const dialog = wrapper.get('dialog[open]');
        const dialogTable = dialog.get('table');

        expect(dialog.text()).toContain('Columns');
        expect(wrapper.findAll('table')).toHaveLength(2);
        expect(dialog.find('[data-region="ScrollRegionExpand"]').exists()).toBe(false);
        // Each table is named by the label of its own region.
        const dialogLabelId = dialogTable.attributes('aria-labelledby') ?? '';
        expect(dialog.get(`[id="${dialogLabelId}"]`).text()).toBe('Columns');

        await dialog.trigger('close');

        expect(wrapper.find('dialog[open]').exists()).toBe(false);
        expect(wrapper.findAll('table')).toHaveLength(1);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountRegion(isExpandable: boolean): VueWrapper {
    const wrapper = mount(Host, { attachTo: document.body, props: { isExpandable } });
    wrappers.push(wrapper);
    return wrapper;
}

function renderTable({ labelId }: { labelId: string }): VNode {
    return h('table', { 'aria-labelledby': labelId });
}
