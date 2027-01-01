// ── External Dependencies & Registrations
import { CableIcon } from '@lucide/vue';
import { defineComponent, ref, type Ref, shallowRef } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import ManageHeader from '@/features/session/_manage/ManageHeader.vue';
import { manageContextKey, type ManageCrumb, manageTrailKey, useManageTrailLevel } from '@/features/session/_manage/manageSection';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('ManageHeader', () => {
    it('names the section, whatever the page', async () => {
        const { wrapper } = await mountHeader({ isNarrow: false });

        expect(wrapper.get('h2').text()).toBe('Manage your plugins');
    });

    it('ends the trail with the page, as text, when nothing is open inside it', async () => {
        const { wrapper } = await mountHeader({ isNarrow: false });

        expect(findCrumbLabels(wrapper)).toStrictEqual(['Contexts']);
        expect(findCrumbLinks(wrapper)).toHaveLength(0);
    });

    it('adds a crumb for each item open inside the page, in the order of their levels', async () => {
        const { wrapper } = await mountHeader({ isNarrow: false, itemLabel: 'Sales', innerItemLabel: 'Orders' });

        expect(findCrumbLabels(wrapper)).toStrictEqual(['Contexts', 'Sales', 'Orders']);
        expect(findCrumbLinks(wrapper).map((link) => link.text())).toStrictEqual(['Contexts', 'Sales']);
    });

    it('closes the item open at the next level when a crumb is selected', async () => {
        const { leaveInnerItem, leaveItem, wrapper } = await mountHeader({ isNarrow: false, itemLabel: 'Sales', innerItemLabel: 'Orders' });

        await findCrumbLink(wrapper, 'Sales').trigger('click');
        expect(leaveInnerItem).toHaveBeenCalledOnce();
        expect(leaveItem).not.toHaveBeenCalled();

        await findCrumbLink(wrapper, 'Contexts').trigger('click');
        expect(leaveItem).toHaveBeenCalledOnce();
    });

    it('drops a crumb when its item closes', async () => {
        const { itemLabel, wrapper } = await mountHeader({ isNarrow: false, itemLabel: 'Sales' });

        itemLabel.value = undefined;
        await flushPromises();

        expect(findCrumbLabels(wrapper)).toStrictEqual(['Contexts']);
    });

    it('leads back to the sidebar from the Workspace icon on a narrow dialog', async () => {
        const { closeDetail, wrapper } = await mountHeader({ isNarrow: true });

        await wrapper.get('[aria-label="Workspace"]').trigger('click');

        expect(closeDetail).toHaveBeenCalledOnce();
    });

    it('keeps the Workspace icon, as an icon that cannot be selected, on a wide dialog', async () => {
        const { closeDetail, wrapper } = await mountHeader({ isNarrow: false });

        const workspaceIcon = wrapper.get('[title="Workspace"]');
        expect(workspaceIcon.find('[data-region="WorkspaceIcon"]').exists()).toBe(true);
        expect(workspaceIcon.attributes('data-region')).toBeUndefined(); // Not an 'ActionWrapper', so not a link or button.
        await workspaceIcon.trigger('click');
        expect(closeDetail).not.toHaveBeenCalled();
    });

    it('shows the Workspace icon alone, muted, for a section that starts no trail, on a wide dialog', async () => {
        const { wrapper } = await mountHeader({ hasTrail: false, isNarrow: false });

        expect(findCrumbLabels(wrapper)).toStrictEqual([]);
        expect(wrapper.get('[data-region="WorkspaceIcon"]').classes()).toContain('text-muted');
        expect(wrapper.find('[data-region="ActionWrapper"]').exists()).toBe(false);
    });

    it('leads back from the Workspace icon alone for a section that starts no trail, on a narrow dialog', async () => {
        const { closeDetail, wrapper } = await mountHeader({ hasTrail: false, isNarrow: true });

        expect(findCrumbLabels(wrapper)).toStrictEqual([]);
        await wrapper.get('[aria-label="Workspace"]').trigger('click');
        expect(closeDetail).toHaveBeenCalledOnce();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Mounts the header as a section does: the trail starts with the section's page, and a list on the page and a list
// inside that one's item each add the item they have open.
async function mountHeader(options: { hasTrail?: boolean; innerItemLabel?: string; isNarrow: boolean; itemLabel?: string }): Promise<{
    closeDetail: ReturnType<typeof vi.fn>;
    itemLabel: Ref<string | undefined>;
    leaveInnerItem: ReturnType<typeof vi.fn>;
    leaveItem: ReturnType<typeof vi.fn>;
    wrapper: VueWrapper;
}> {
    const closeDetail = vi.fn();
    const leaveItem = vi.fn();
    const leaveInnerItem = vi.fn();
    const itemLabel = ref(options.itemLabel);
    const innerItemLabel = ref(options.innerItemLabel);
    // Stands in for a section and the lists inside it. The trail is provided for the whole app, because a component
    // cannot read what it provides itself.
    const Section = defineComponent({
        components: { ManageHeader },
        setup() {
            useManageTrailLevel(2, () => (innerItemLabel.value === undefined ? undefined : { id: 'innerItem', label: innerItemLabel.value }), leaveInnerItem);
            useManageTrailLevel(1, () => (itemLabel.value === undefined ? undefined : { id: 'item', label: itemLabel.value }), leaveItem);
        },
        template: '<ManageHeader />'
    });
    const router = await buildMemoryRouter();
    const wrapper = mount(Section, {
        global: {
            plugins: [router],
            provide: {
                [manageContextKey as symbol]: {
                    closeDetail,
                    currentSection: ref({ icon: CableIcon, label: 'Manage your plugins' }),
                    isNarrow: ref(options.isNarrow),
                    openDetail: vi.fn()
                },
                [manageTrailKey as symbol]: options.hasTrail === false ? null : { levels: shallowRef({}), page: buildPageCrumb }
            }
        }
    });
    await flushPromises();
    return { closeDetail, itemLabel, leaveInnerItem, leaveItem, wrapper };
}

function buildPageCrumb(): ManageCrumb {
    return { id: 'contexts', label: 'Contexts' };
}

// The crumbs with a name, which leaves out the Workspace icon.
function findCrumbLabels(wrapper: VueWrapper): string[] {
    return wrapper.findAll('[data-region="TaskTrail"] span.truncate').map((label) => label.text());
}

function findCrumbLinks(wrapper: VueWrapper): ReturnType<VueWrapper['findAll']> {
    return wrapper.findAll('[data-region="TaskTrail"] [data-region="ActionWrapper"]').filter((link) => link.text() !== '');
}

function findCrumbLink(wrapper: VueWrapper, label: string): ReturnType<VueWrapper['find']> {
    const link = findCrumbLinks(wrapper).find((candidate) => candidate.text() === label);
    if (link === undefined) throw new Error(`No crumb link reads '${label}'.`);
    return link;
}
