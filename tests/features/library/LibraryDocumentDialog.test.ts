// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import LibraryDocumentDialog from '@/features/library/LibraryDocumentDialog.vue';
import LibraryDocumentPanel from '@/features/library/LibraryDocumentPanel.vue';
import { queryClient } from '@/services/queryClient';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONTENTS = [
    {
        id: 'guide',
        label: 'Guide',
        items: [
            { id: 'manage-data', label: 'Manage Your Data', slug: 'settings/manage-data', title: 'Manage Your Data' },
            { id: 'manage-account', label: 'Manage Your Account', slug: 'settings/manage-account', title: 'Manage Your Account' }
        ]
    }
];

// The dialog and the page are tested on their own, so each stands in as a plain element here.
const STUBS = { Dialog: { template: '<div><slot /></div>' }, LibraryDocumentPanel: true };

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const openMock = vi.fn();

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('LibraryDocumentDialog', () => {
    beforeEach(() => {
        queryClient.clear();
        vi.stubGlobal(
            'fetch',
            vi.fn<() => Promise<Response>>().mockImplementation(() => Promise.resolve(Response.json(CONTENTS)))
        );
        vi.stubGlobal('open', openMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it('shows the page it is given, at its anchor, with the title the library’s contents hold', async () => {
        const wrapper = await mountDialog();

        expect(findPage(wrapper).props()).toStrictEqual({ anchor: 'review-your-activity', slug: 'settings/manage-data', title: 'Manage Your Data' });
    });

    it('opens another library page in the same dialog, at its top', async () => {
        const wrapper = await mountDialog();

        findPage(wrapper).vm.$emit('followLink', 'https://www.dpuse.app/guide/settings/manage-account#delete-your-account');
        await flushPromises();

        expect(findPage(wrapper).props()).toStrictEqual({ anchor: '', slug: 'settings/manage-account', title: 'Manage Your Account' });
        expect(openMock).not.toHaveBeenCalled();
    });

    it('opens a link to anything else in a new tab, and keeps its page', async () => {
        const wrapper = await mountDialog();

        findPage(wrapper).vm.$emit('followLink', 'https://web.dev/articles/vitals');
        findPage(wrapper).vm.$emit('followLink', 'https://www.dpuse.app/blog/');
        await flushPromises();

        expect(openMock.mock.calls).toStrictEqual([
            ['https://web.dev/articles/vitals', '_blank', 'noopener'],
            ['https://www.dpuse.app/blog/', '_blank', 'noopener']
        ]);
        expect(findPage(wrapper).props('slug')).toBe('settings/manage-data');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function findPage(wrapper: VueWrapper): VueWrapper<InstanceType<typeof LibraryDocumentPanel>> {
    return wrapper.findComponent(LibraryDocumentPanel);
}

async function mountDialog(): Promise<VueWrapper> {
    const wrapper = mount(LibraryDocumentDialog, {
        global: { plugins: [[VueQueryPlugin, { queryClient }]], stubs: STUBS },
        props: { anchor: 'review-your-activity', slug: 'settings/manage-data' }
    });
    await flushPromises();
    return wrapper;
}
