// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import AccountDetail from '@/features/session/dataPanel/_components/AccountDetail.vue';
import { accountConfigStatus, connectionAccountConfigs } from '@/state/configs';
import { accountId, sessionIsAuthenticated } from '@/state/session';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    accountConfigStatus.value = { typeId: 'pending' };
    accountId.value = undefined;
    connectionAccountConfigs.value = [];
    sessionIsAuthenticated.value = undefined;
});

describe('AccountDetail', () => {
    it('shows the account ID and how many services are connected to the account', () => {
        sessionIsAuthenticated.value = true;
        accountId.value = 'account-1';
        accountConfigStatus.value = { typeId: 'ready' };
        connectionAccountConfigs.value = [
            { connectorId: 'dpuse-connector-dropbox', externalAccountId: 'dbid:1', id: 'connection-1' },
            { connectorId: 'dpuse-connector-dropbox', externalAccountId: 'dbid:2', id: 'connection-2' }
        ];

        const wrapper = mount(AccountDetail);

        expect(wrapper.find('dl').text()).toBe('Account IDaccount-1Connections2');
    });

    it('says the number of connections is unknown until they arrive, not that there are none', () => {
        sessionIsAuthenticated.value = true;
        accountId.value = 'account-1';

        const wrapper = mount(AccountDetail);

        expect(wrapper.find('dl').text()).toBe('Account IDaccount-1ConnectionsUnknown');
    });
});
