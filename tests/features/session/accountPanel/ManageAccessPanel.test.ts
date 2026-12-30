// ── External Dependencies & Registrations
import type { User } from '@teamhanko/hanko-frontend-sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ManageAccessPanel from '@/features/session/accountPanel/ManageAccessPanel.vue';
import { retrieveAuthUser } from '@/services/auth';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/services/auth', () => ({ retrieveAuthUser: vi.fn() }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.resetAllMocks();
});

describe('ManageAccessPanel', () => {
    it('lists each passkey by name with when it was added and last used', async () => {
        const wrapper = await mountPanel({ passkeys: [buildKey('1', { last_used_at: '2026-03-04T12:00:00Z', name: 'Phone' }), buildKey('2')] });

        const passkeys = wrapper.findAll('[data-keys="passkeys"] > li');
        expect(passkeys.map((passkey) => passkey.find('h4').text())).toStrictEqual(['Phone', 'Unnamed passkey']);
        expect(passkeys.map((passkey) => passkey.findAll('dd')[1]?.text())).toStrictEqual([expect.stringContaining('2026'), 'Unknown']);
    });

    it('says when the user has no passkey, security key or linked provider', async () => {
        const wrapper = await mountPanel();

        expect(wrapper.text()).toContain("You haven't added a passkey.");
        expect(wrapper.text()).toContain("You haven't added a security key.");
        expect(wrapper.text()).toContain("You haven't linked another provider, such as Google.");
    });

    it('lists linked providers, and says what it cannot know', async () => {
        const wrapper = await mountPanel({
            identities: [{ id: '1', provider: 'Google' }],
            mfa_config: { auth_app_set_up: true, security_keys_enabled: true, totp_enabled: true }
        });

        expect(wrapper.find('[data-identities]').text()).toBe('Google');
        expect(wrapper.find('[data-other]').text()).toBe('PasswordUnknownAuthenticator appSet up');
    });

    it('shows a failure in place of the details', async () => {
        vi.mocked(retrieveAuthUser).mockRejectedValueOnce(new Error('offline'));
        const wrapper = await mountPanel();

        expect(wrapper.findComponent({ name: 'ErrorNotice' }).exists()).toBe(true);
        expect(wrapper.find('[data-other]').exists()).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildKey(id: string, overrides: Partial<NonNullable<User['passkeys']>[number]> = {}): NonNullable<User['passkeys']>[number] {
    return {
        aaguid: '',
        attestation_type: 'none',
        backup_eligible: 'true',
        backup_state: 'true',
        created_at: '2026-01-02T12:00:00Z',
        id,
        public_key: '',
        transports: 'internal',
        ...overrides
    };
}

async function mountPanel(overrides: Partial<User> = {}): Promise<VueWrapper> {
    vi.mocked(retrieveAuthUser).mockResolvedValue({ created_at: '2026-01-02T12:00:00Z', updated_at: '2026-02-03T12:00:00Z', user_id: 'user-1', ...overrides });
    const wrapper = mount(ManageAccessPanel);
    await flushPromises();
    return wrapper;
}
