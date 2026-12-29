// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import ConnectionsDetail from '@/features/session/dataPanel/_components/ConnectionsDetail.vue';
import { sessionIsAuthenticated } from '@/state/session';
import { accountConfigStatus, connectionAccountConfigs } from '@/state/configs';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    accountConfigStatus.value = { typeId: 'pending' };
    connectionAccountConfigs.value = [];
    sessionIsAuthenticated.value = undefined;
});

describe('ConnectionsDetail', () => {
    it('shows what is kept for each connection, and says its access tokens are kept without showing them', () => {
        sessionIsAuthenticated.value = true;
        accountConfigStatus.value = { typeId: 'ready' };
        connectionAccountConfigs.value = [
            { connectorId: 'dpuse-connector-dropbox', externalAccountId: 'dbid:1', id: 'connection-1' },
            { connectorId: 'dpuse-connector-dropbox', externalAccountId: undefined, id: 'connection-2' }
        ];

        const wrapper = mount(ConnectionsDetail);

        expect(wrapper.findAll('li').map((item) => item.find('dl').text())).toStrictEqual([
            "Connection IDconnection-1Account ID at the servicedbid:1Access tokensKept on DPUse's servers and never shown",
            "Connection IDconnection-2Account ID at the serviceUnknownAccess tokensKept on DPUse's servers and never shown"
        ]);
        // The app has no connector configs in this test, so each connection is named by its connector's id.
        expect(wrapper.findAll('h3').map((heading) => heading.text())).toStrictEqual(['dpuse-connector-dropbox', 'dpuse-connector-dropbox']);
    });

    it('says no services are connected once the connections have arrived empty, and waits until then', async () => {
        sessionIsAuthenticated.value = true;
        const wrapper = mount(ConnectionsDetail);
        expect(wrapper.text()).not.toContain("You haven't connected any services.");

        accountConfigStatus.value = { typeId: 'ready' };
        await wrapper.vm.$nextTick();

        expect(wrapper.text()).toContain("You haven't connected any services.");
    });
});
