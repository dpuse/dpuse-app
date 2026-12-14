// ── External Dependencies & Registrations
import { defineComponent, h, type VNode } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { type RowData, useTable } from '@tanstack/vue-table';

// ── Local Framework
import { tableFeatureSet } from '@/components/ui/table/tableFeatures';
import TableHeaderCell from '@/components/ui/table/TableHeaderCell.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('TableHeaderCell', () => {
    // A browser may not scroll the table to a control that takes focus in its sticky header, so the table does.
    it('tells the table, a frame later, when a control inside it takes keyboard focus', async () => {
        const wrapper = mountHeaderCell(true);

        await wrapper.get('button').trigger('focusin');
        expect(findHeaderCell(wrapper).emitted('focusByKeyboard')).toBeUndefined();

        await waitForFrame();
        expect(findHeaderCell(wrapper).emitted('focusByKeyboard')).toHaveLength(1);
    });

    it('says nothing when the focus comes from a press, which must not move the table', async () => {
        const wrapper = mountHeaderCell(false);

        await wrapper.get('button').trigger('focusin');
        await waitForFrame();

        expect(findHeaderCell(wrapper).emitted('focusByKeyboard')).toBeUndefined();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// jsdom cannot tell keyboard focus from a press, so the test says which one the browser would report for the button.
function mountHeaderCell(focusIsFromKeyboard: boolean): VueWrapper {
    const wrapper = mount(
        defineComponent({
            setup() {
                const table = useTable<typeof tableFeatureSet, RowData>({ features: tableFeatureSet, data: [], columns: [{ id: 'name', header: 'Name' }] });
                return (): VNode => h(TableHeaderCell, { header: table.getCenterLeafHeaders()[0] });
            }
        }),
        { attachTo: document.body }
    );
    vi.spyOn(wrapper.get('button').element, 'matches').mockReturnValue(focusIsFromKeyboard);
    return wrapper;
}

function findHeaderCell(wrapper: VueWrapper): VueWrapper {
    return wrapper.getComponent(TableHeaderCell) as VueWrapper;
}

function waitForFrame(): Promise<void> {
    return new Promise((resolve) => {
        requestAnimationFrame(() => {
            resolve();
        });
    });
}
