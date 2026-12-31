// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

enableAutoUnmount(afterEach);

describe('ScrollArea', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('takes keyboard focus and is named for screen readers when it has a label and can scroll', async () => {
        const wrapper = await mountArea({ label: 'Icons', scrollHeight: 1000 });

        const region = wrapper.get('[role="region"]');
        expect(region.attributes('aria-label')).toBe('Icons');
        expect(region.attributes('tabindex')).toBe('0');
    });

    it('takes no keyboard focus while all its content is in view', async () => {
        const wrapper = await mountArea({ label: 'Icons', scrollHeight: 400 });

        expect(wrapper.get('[role="region"]').attributes('tabindex')).toBeUndefined();
    });

    it('is not a region and sets no keyboard focus without a label', async () => {
        const wrapper = await mountArea({ scrollHeight: 1000 });

        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.find('[tabindex="0"]:not([role="scrollbar"])').exists()).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// jsdom lays nothing out, so every element is given its height.
async function mountArea({ label, scrollHeight }: { label?: string; scrollHeight: number }): Promise<VueWrapper> {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
    const wrapper = mount(ScrollArea, { props: { label } });
    await wrapper.vm.$nextTick();
    return wrapper;
}
