// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import ConnectorDetail from '@/features/studio/dataViews/_components/ConnectorDetail.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('ConnectorDetail', () => {
    it('links the connector’s name to the plugins dialog, open on that connector, with the rest of the query kept', async () => {
        const router = await buildMemoryRouter('?studio=1');
        const dataViewConnection = { categoryLabel: 'File Store', connectorId: 'dropbox', connectorLabel: 'Dropbox', status: undefined, version: '1.0.0' };

        const wrapper = mount(ConnectorDetail, { global: { plugins: [router] }, props: { dataViewConnection } });
        const link = wrapper.find('a');

        expect(link.text()).toBe('Dropbox');
        expect(router.resolve(link.attributes('href') ?? '').query).toEqual({ dlg: 'plugins', plg: 'connectors/dropbox', studio: '1' });
    });
});
