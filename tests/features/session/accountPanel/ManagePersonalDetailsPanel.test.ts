// ── External Dependencies & Registrations
import type { User } from '@teamhanko/hanko-frontend-sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { accountId } from '@/state/session';
import ManagePersonalDetailsPanel from '@/features/session/accountPanel/ManagePersonalDetailsPanel.vue';
import { retrieveAuthUser } from '@/services/auth';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/services/auth', () => ({ retrieveAuthUser: vi.fn() }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    accountId.value = undefined;
    vi.resetAllMocks();
});

describe('ManagePersonalDetailsPanel', () => {
    it('shows who the user is, with a blank for a name or username they do not have', async () => {
        accountId.value = 'account-1';
        const wrapper = await mountPanel(buildUser({ name: 'Ada Lovelace' }));

        const terms = wrapper.findAll('dt').map((term) => term.text());
        const values = wrapper.findAll('dd').map((value) => value.text());
        expect(terms).toStrictEqual(['Name', 'Username', 'Account ID', 'Created', 'Last updated']);
        expect(values.slice(0, 3)).toStrictEqual(['Ada Lovelace', '', 'account-1']);
        expect(values[3]).toContain('2026');
    });

    it('lists each email address with whether it is the primary one and whether it is verified', async () => {
        const wrapper = await mountPanel(
            buildUser({
                emails: [
                    { address: 'ada@example.com', id: '1', is_primary: true, is_verified: true },
                    { address: 'work@example.com', id: '2', is_primary: false, is_verified: false }
                ]
            })
        );

        expect(wrapper.findAll('li').map((item) => item.text())).toStrictEqual(['ada@example.comPrimaryVerified', 'work@example.comNot verified']);
    });

    it('shows a failure in place of the details, and reads them again on retry', async () => {
        vi.mocked(retrieveAuthUser).mockRejectedValueOnce(new Error('offline'));
        const wrapper = await mountPanel(buildUser());
        expect(wrapper.find('dl').exists()).toBe(false);

        await wrapper.findComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
        await flushPromises();

        expect(wrapper.find('dl').exists()).toBe(true);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildUser(overrides: Partial<User> = {}): User {
    return { created_at: '2026-01-02T12:00:00Z', updated_at: '2026-02-03T12:00:00Z', user_id: 'user-1', ...overrides };
}

async function mountPanel(user: User): Promise<VueWrapper> {
    vi.mocked(retrieveAuthUser).mockResolvedValue(user);
    const wrapper = mount(ManagePersonalDetailsPanel);
    await flushPromises();
    return wrapper;
}
