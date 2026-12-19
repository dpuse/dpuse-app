// ── External Dependencies & Registrations
import { CableIcon } from '@lucide/vue';
import { ref } from 'vue';
import { useElementSize } from '@vueuse/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import TaskTrail from '@/components/ui/TaskTrail.vue';
import type { TaskTrailContent } from '@/components/ui/taskTrail';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
// jsdom lays nothing out, so the trail's width and the width its names need in full are set by each test.
vi.mock('@vueuse/core', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useElementSize: vi.fn(() => ({ height: ref(0), stop: vi.fn(), width: ref(0) }))
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const NARROW = { fullWidth: 500, navWidth: 200 };
const WIDE = { fullWidth: 200, navWidth: 500 };

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('TaskTrail', () => {
    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
    });

    it('shows each crumb in order, with crumbs that go somewhere as links or buttons and the rest as text', async () => {
        const select = vi.fn();
        const wrapper = await mountTrail({
            items: [
                { id: 'context', label: 'Context', to: '/up' },
                { id: 'area', label: 'Human Resource', select },
                { id: 'model', label: 'Workforce' }
            ],
            label: 'Level'
        });

        expect(crumbText(wrapper)).toBe('Context/Human Resource/Workforce');
        const actions = wrapper.findAll('a, button'); // A crumb with a route is a link, and one that runs code is a button.
        expect(actions.map((action) => action.text())).toStrictEqual(['Context', 'Human Resource']);

        await actions[1]?.trigger('click');
        expect(select).toHaveBeenCalledOnce();
    });

    it('shows an icon-only crumb as its icon, named by its tooltip', async () => {
        const wrapper = await mountTrail({ items: [{ id: 'connection', label: 'Work', icon: CableIcon, isLabelHidden: true }], label: 'Trail' });

        const crumb = wrapper.get('[title="Work"]');
        expect(crumb.attributes('aria-label')).toBe('Work');
        expect(crumb.text()).toBe('');
    });

    it('shows every crumb while the trail is wide enough for them', async () => {
        setWidths(WIDE);
        const wrapper = await mountTrail(buildFolderTrail());

        expect(crumbText(wrapper)).toBe('Work/HR/2024/people.csv');
        expect(wrapper.find('[data-region="TaskTrailHiddenToggle"]').exists()).toBe(false);
    });

    it('keeps the first and last crumbs and shows the ones between them as one button while the trail is too narrow', async () => {
        setWidths(NARROW);
        const wrapper = await mountTrail(buildFolderTrail());

        expect(crumbText(wrapper)).toBe('Work//people.csv');
        const toggle = wrapper.get('[data-region="TaskTrailHiddenToggle"]');
        expect(toggle.attributes()).toMatchObject({ 'aria-expanded': 'false', 'aria-label': 'Show the rest of the path', title: 'HR / 2024' });
    });

    it('lists the hidden crumbs in a menu, and goes to the one chosen', async () => {
        setWidths(NARROW);
        const selectFolder = vi.fn();
        const wrapper = await mountTrail(buildFolderTrail(selectFolder));

        await wrapper.get('[data-region="TaskTrailHiddenToggle"]').trigger('click');
        const menuItems = wrapper.findAll('[role="menuitem"]');
        expect(wrapper.get('[role="menu"]').attributes('aria-label')).toBe('Rest of the path');
        expect(menuItems.map((menuItem) => menuItem.text())).toStrictEqual(['HR', '2024']);

        await menuItems[1]?.trigger('click');
        expect(selectFolder).toHaveBeenCalledExactlyOnceWith('2024');
        expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    });

    it('follows the route of a hidden crumb chosen from the menu', async () => {
        setWidths(NARROW);
        const wrapper = await mountTrail({
            items: [
                { id: 'context', label: 'Context' },
                { id: 'area', label: 'Human Resource', to: '/up' },
                { id: 'model', label: 'Workforce' }
            ],
            label: 'Level'
        });
        const push = vi.spyOn(wrapper.vm.$router, 'push').mockResolvedValue(undefined);

        await wrapper.get('[data-region="TaskTrailHiddenToggle"]').trigger('click');
        await wrapper.get('[role="menuitem"]').trigger('click');

        expect(push).toHaveBeenCalledExactlyOnceWith('/up');
    });

    it('shows hidden crumbs that go nowhere as text, named by its tooltip, with no menu', async () => {
        setWidths(NARROW);
        const wrapper = await mountTrail({
            items: [
                { id: 'connection', label: 'Work' },
                { id: 'folder-0', label: 'HR' },
                { id: 'folder-1', label: '2024' },
                { id: 'item', label: 'people.csv' }
            ],
            label: 'Trail'
        });

        expect(wrapper.get('[data-region="TaskTrailHidden"]').attributes('title')).toBe('HR / 2024');
        expect(wrapper.find('[aria-haspopup="menu"]').exists()).toBe(false);
    });

    it('lets the last crumb shrink only after the crumbs before it, and never an icon-only crumb', async () => {
        const wrapper = await mountTrail({
            items: [
                { id: 'home', label: 'Library', icon: CableIcon, isLabelHidden: true },
                { id: 'folder', label: 'Guide' },
                { id: 'page', label: 'Get Started' }
            ],
            label: 'Trail'
        });
        const crumbs = wrapper.findAll('nav > span:not([aria-hidden])');

        expect(crumbs[0]?.classes()).toContain('flex-none');
        expect(crumbs[1]?.classes()).toContain('shrink-[1000000]');
        expect(crumbs[2]?.classes()).not.toContain('shrink-[1000000]');
        expect(crumbs[2]?.classes()).not.toContain('shrink-0');
        expect(crumbs[2]?.get('span').classes()).toContain('truncate');
    });

    it('keeps a last crumb that is a link in the text colour, unless it leads back from an item the trail leaves out', async () => {
        const items = [
            { id: 'folder', label: 'Guide', select: (): void => undefined },
            { id: 'last', label: 'Get Started', select: (): void => undefined }
        ];

        const current = await mountTrail({ items, label: 'Trail' });
        const leadsBack = await mountTrail({ items, label: 'Trail', lastItemLeadsBack: true });

        expect(findLinkClasses(current)).toEqual([true, false]);
        expect(findLinkClasses(leadsBack)).toEqual([true, true]);
    });

    it('is named for screen readers while it has links, and hidden from them while it is only text', async () => {
        const linked = await mountTrail({ items: [{ id: 'context', label: 'Context', to: '/up' }], label: 'Level' });
        const textOnly = await mountTrail({ items: [{ id: 'context', label: 'Context' }], label: 'Level' });

        expect(linked.get('nav').attributes()).toMatchObject({ 'aria-label': 'Level' });
        expect(linked.get('nav').attributes('aria-hidden')).toBeUndefined();
        expect(textOnly.get('nav').attributes('aria-hidden')).toBe('true');
    });

    it('shows the empty text, pale, while there are no crumbs', async () => {
        const wrapper = await mountTrail({ emptyText: 'Select a data view', items: [], label: 'Trail' });

        expect(wrapper.get('.text-subtle').text()).toBe('Select a data view');
    });

    it('leaves out the empty text once there are crumbs', async () => {
        const wrapper = await mountTrail({ emptyText: 'Select a data view', items: [{ id: 'model', label: 'Workforce' }], label: 'Trail' });

        expect(wrapper.text()).toBe('Workforce');
    });

    it('gives way to one button back, followed by the last crumb', async () => {
        const back = { label: 'Files', select: vi.fn() };
        const wrapper = await mountTrail({
            back,
            items: [
                { id: 'connection', label: 'Work' },
                { id: 'item', label: 'people.csv' }
            ],
            label: 'Trail'
        });

        expect(wrapper.text()).toBe('Files/people.csv');
        await wrapper.get('[aria-label="Back to Files"]').trigger('click');
        expect(back.select).toHaveBeenCalledOnce();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The trail measures itself first, then the hidden copy with every name in full.
function setWidths({ fullWidth, navWidth }: { fullWidth: number; navWidth: number }): void {
    vi.mocked(useElementSize)
        .mockReturnValueOnce({ height: ref(0), stop: vi.fn(), width: ref(navWidth) })
        .mockReturnValueOnce({ height: ref(0), stop: vi.fn(), width: ref(fullWidth) });
}

// Attached to the page, because a menu only takes focus and closes on a choice there.
async function mountTrail(content: TaskTrailContent): Promise<VueWrapper> {
    const router = await buildMemoryRouter();
    const wrapper = mount(TaskTrail, { attachTo: document.body, props: content, global: { plugins: [router] } });
    wrappers.push(wrapper);
    return wrapper;
}

// A connection, two folders and an item, as a data view's trail has. The folders go somewhere when 'selectFolder' is given.
function buildFolderTrail(selectFolder?: (label: string) => void): TaskTrailContent {
    const select = (label: string) => (): void => {
        selectFolder?.(label);
    };
    return {
        items: [
            { id: 'connection', label: 'Work' },
            { id: 'folder-0', label: 'HR', select: select('HR') },
            { id: 'folder-1', label: '2024', select: select('2024') },
            { id: 'item', label: 'people.csv' }
        ],
        label: 'Trail'
    };
}

// The words of the crumbs on screen, without the hidden copy that measures the trail.
function crumbText(wrapper: VueWrapper): string {
    const nav = wrapper.get('nav').element.cloneNode(true) as HTMLElement;
    nav.querySelector('.invisible')?.remove();
    return nav.textContent.trim();
}

// Whether each link in the trail is in the accent colour, leaving out the hidden copy the trail measures itself with.
function findLinkClasses(wrapper: VueWrapper): boolean[] {
    return wrapper
        .findAll('nav button')
        .filter((link) => link.element.closest('.invisible') == null)
        .map((link) => link.classes().includes('text-accent'));
}
