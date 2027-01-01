// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import IssueFixedNotice from '@/components/ui/IssueFixedNotice.vue';
import { restoredSelectionId } from '@/state/assistantHandoff';
import { announceErrorGroupStatus, clearFixedErrorGroups, fixedErrorGroupIds } from '@/state/errorGroups';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('IssueFixedNotice', () => {
    afterEach(() => {
        clearFixedErrorGroups();
        restoredSelectionId.value = undefined;
    });

    it('says how many issues are fixed', async () => {
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });
        const wrapper = mount(IssueFixedNotice, { global: { plugins: [await buildMemoryRouter()] } });
        expect(wrapper.get('p').text()).toBe('An issue you had has been fixed.');

        announceErrorGroupStatus({ id: 'b', statusId: 'fixed' });
        await flushPromises();

        expect(wrapper.get('p').text()).toBe('2 issues you had have been fixed.');
    });

    it('opens the data dialog on the issues', async () => {
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });
        const router = await buildMemoryRouter();
        const wrapper = mount(IssueFixedNotice, { global: { plugins: [router] } });

        await wrapper.findAll('button')[0]?.trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.query.dlg).toBe('data');
        expect(restoredSelectionId.value).toBe('issues');
        expect(fixedErrorGroupIds.value).toStrictEqual([]);
    });

    it('closes with its ✕', async () => {
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });
        const wrapper = mount(IssueFixedNotice, { global: { plugins: [await buildMemoryRouter()] } });

        await wrapper.get('[aria-label="Close notice"]').trigger('click');

        expect(fixedErrorGroupIds.value).toStrictEqual([]);
    });
});
