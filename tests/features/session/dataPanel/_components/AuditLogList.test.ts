// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import AuditLogList from '@/features/session/dataPanel/_components/AuditLogList.vue';
import { type AuditLog, type AuditLogTypeId, retrieveAuditLogs } from '@/features/session/dataPanel/_auditLogQuery';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/features/session/dataPanel/_auditLogQuery', () => ({ retrieveAuditLogs: vi.fn() }));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Two events today and two more two days ago, at noon in the time zone the tests run in.
const AUDIT_LOGS: AuditLog[] = [
    buildAuditLog('a', 'user_logged_out', 0),
    buildAuditLog('b', 'login_success', 0),
    buildAuditLog('c', 'login_failure', 2, { error: 'Wrong passcode' }),
    buildAuditLog('d', 'passkey_created', 2, { details: { name: 'Phone' } })
];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
});

describe('AuditLogList', () => {
    it('says the events are examples', async () => {
        const wrapper = await mountList(AUDIT_LOGS);

        expect(wrapper.find('[data-example]').text()).toContain('These are example events, not your own.');
    });

    it('lists each event by name with its address, and counts the events in each group', async () => {
        const wrapper = await mountList(AUDIT_LOGS);

        expect(wrapper.findAll('li button').map((row) => row.text())).toStrictEqual([
            expect.stringMatching(/^Signed out.*192\.0\.2\.1$/u),
            expect.stringMatching(/^Signed in.*192\.0\.2\.1$/u),
            expect.stringMatching(/^Sign-in failed.*192\.0\.2\.1$/u),
            expect.stringMatching(/^Passkey added.*192\.0\.2\.1$/u)
        ]);
        expect(wrapper.findAll('[data-item]').map((item) => item.text())).toStrictEqual(['Sign-in 1', 'Sign-out 1', 'Account change 1', 'Failure 1']);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 4 of 4 events');
    });

    it('reads the events of the days the chart shows, once', async () => {
        const wrapper = await mountList(AUDIT_LOGS);
        const now = new Date();

        expect(wrapper.findAll('[data-day]')).toHaveLength(31);
        expect(retrieveAuditLogs).toHaveBeenCalledExactlyOnceWith(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30).toISOString());
    });

    it('leaves a group out of the list and the chart when its legend item is selected', async () => {
        const wrapper = await mountList(AUDIT_LOGS);
        expect(wrapper.findAll('[data-day]').at(-3)?.find('[data-segment="error"]').attributes('style')).toContain('height: 50%');

        await wrapper.find('[data-item="failure"]').trigger('click');

        expect(wrapper.text()).not.toContain('Sign-in failed');
        expect(wrapper.find('[data-count]').text()).toBe('Showing 3 of 4 events');
        expect(wrapper.findAll('[data-day]').at(-3)?.find('[data-segment="error"]').attributes('style')).toContain('height: 0%');
    });

    it('lists only the events of the day chosen in the chart, and says when there are none', async () => {
        const wrapper = await mountList(AUDIT_LOGS);

        // A click with no pointer, as the keyboard makes.
        await wrapper.findAll('[data-day]').at(-3)?.trigger('click', { detail: 0 });
        expect(wrapper.findAll('li button')).toHaveLength(2);

        await wrapper.findAll('[data-day]').at(-2)?.trigger('click', { detail: 0 });
        expect(wrapper.text()).toContain('No events of the types chosen in the period chosen.');
    });

    it('shows every field that has a value for the event selected, and closes it when the filter changes', async () => {
        const wrapper = await mountList(AUDIT_LOGS);

        await wrapper.findAll('li button').at(3)?.trigger('click');
        await flushPromises();

        expect(wrapper.findAll('li button').at(3)?.attributes('aria-current')).toBe('true');
        const detail = wrapper.find('[data-region="ActivityEventDetail"]');
        expect(detail.findAll('dt').map((term) => term.text())).toStrictEqual([
            'created_at',
            'details',
            'id',
            'meta_http_request_id',
            'meta_source_ip',
            'meta_user_agent',
            'type',
            'updated_at'
        ]);
        expect(detail.text()).toContain('{"name":"Phone"}');

        await wrapper.find('[data-item="failure"]').trigger('click');
        expect(wrapper.find('li button[aria-current]').exists()).toBe(false);
    });

    it('says nothing has been recorded when there are no events', async () => {
        const wrapper = await mountList([]);

        expect(wrapper.text()).toContain('Nothing has been recorded in the last 30 days.');
    });

    it('shows a failure in place of the list, and reads again on retry', async () => {
        const wrapper = await mountList(new Error('offline'));
        expect(wrapper.find('[data-region="EventLegend"]').exists()).toBe(false);

        vi.mocked(retrieveAuditLogs).mockResolvedValue(AUDIT_LOGS);
        await wrapper.findComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
        await flushPromises();

        expect(wrapper.findAll('li button')).toHaveLength(4);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildAuditLog(id: string, type: AuditLogTypeId, daysAgo: number, overrides: Partial<AuditLog> = {}): AuditLog {
    const now = new Date();
    const createdAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12).toISOString();
    return {
        created_at: createdAt,
        details: null,
        id,
        meta_http_request_id: `request-${id}`,
        meta_source_ip: '192.0.2.1',
        meta_user_agent: 'Test browser',
        type,
        updated_at: createdAt,
        ...overrides
    };
}

// Mounts the list 400px wide, because jsdom lays nothing out and the panel shows nothing until it has a width. An error
// in place of the events fails the read.
async function mountList(auditLogs: AuditLog[] | Error): Promise<VueWrapper> {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    if (auditLogs instanceof Error) vi.mocked(retrieveAuditLogs).mockRejectedValue(auditLogs);
    else vi.mocked(retrieveAuditLogs).mockResolvedValue(auditLogs);
    const wrapper = mount(AuditLogList, { attachTo: document.body });
    await flushPromises();
    return wrapper;
}
