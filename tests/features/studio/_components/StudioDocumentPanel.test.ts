// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import StudioDocumentPanel from '@/features/studio/_components/StudioDocumentPanel.vue';
import { gridDetailIsWide, gridDetailWidthKey } from '@/components/ui/grid/gridDetail';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('StudioDocumentPanel', () => {
    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        gridDetailIsWide.value = true;
    });

    describe('width button', () => {
        it('switches the detail between wide and narrow, before the document’s own actions, and is named for what it does next', async () => {
            const wrapper = await mountPanel({ canChange: true, isOffered: true });
            const widthToggle = wrapper.get('[data-region="DetailWidthToggle"]');

            expect(widthToggle.attributes('aria-label')).toBe('Narrow the detail');
            expect(widthToggle.attributes('aria-pressed')).toBeUndefined();
            expect(widthToggle.element.nextElementSibling?.matches('[data-test="action"]')).toBe(true);

            await widthToggle.trigger('click');
            expect(gridDetailIsWide.value).toBe(false);
            expect(widthToggle.attributes('aria-label')).toBe('Widen the detail');

            await widthToggle.trigger('click');
            expect(gridDetailIsWide.value).toBe(true);
        });

        it('stays in place, disabled, when the panel has no room for the two widths to differ', async () => {
            const wrapper = await mountPanel({ canChange: false, isOffered: true });

            expect(wrapper.get('[data-region="DetailWidthToggle"]').attributes('disabled')).toBeDefined();
        });

        it('is left out where the panel offers no widths, and where no panel is above', async () => {
            const unofferedPanel = await mountPanel({ canChange: true, isOffered: false });
            const standalonePanel = await mountPanel();

            expect(unofferedPanel.find('[data-region="DetailWidthToggle"]').exists()).toBe(false);
            expect(standalonePanel.find('[data-region="DetailWidthToggle"]').exists()).toBe(false);
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// 'detailWidth' stands for the panel above, which says whether the detail's two widths are offered and can differ.
async function mountPanel(detailWidth?: { canChange: boolean; isOffered: boolean }): Promise<VueWrapper> {
    const router = await buildMemoryRouter();
    const wrapper = mount(StudioDocumentPanel, {
        global: {
            plugins: [router],
            provide: detailWidth ? { [gridDetailWidthKey as symbol]: { canChange: ref(detailWidth.canChange), isOffered: ref(detailWidth.isOffered) } } : {}
        },
        props: { title: 'People' },
        slots: { actions: () => h('button', { 'data-test': 'action' }) }
    });
    wrappers.push(wrapper);
    return wrapper;
}
