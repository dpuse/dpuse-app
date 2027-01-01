// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ErrorGroupList from '@/features/session/dataPanel/_components/ErrorGroupList.vue';
import { announceErrorGroupStatus, type ErrorGroupStatusId, fixedErrorGroupIds } from '@/state/errorGroups';
import { type ErrorGroup, retrieveErrorGroups } from '@/features/session/dataPanel/_telemetryQuery';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/features/session/dataPanel/_telemetryQuery', () => ({ retrieveErrorGroups: vi.fn() }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
});

describe('ErrorGroupList', () => {
    it('lists each problem once, named by the DPUse error nearest its cause', async () => {
        const wrapper = await mountList([buildErrorGroup('a'), buildErrorGroup('b', { count: 1, errors: [{ locator: '', message: 'Out of memory.', name: 'RangeError' }] })]);

        expect(wrapper.findAll('li button').map((row) => row.text())).toStrictEqual([
            expect.stringMatching(/^Failed to preview the file\..*Happened 12 times, last on Dec 31/u),
            expect.stringMatching(/^Out of memory\..*Happened once, on Dec 31/u)
        ]);
    });

    it.each<[ErrorGroupStatusId | null, string, string]>([
        ['open', 'Open', "isn't fixed yet"],
        ['fixed', 'Fixed', 'has been fixed'],
        ['recurred', 'Happened again', 'it has happened again'],
        ['noActionPlanned', 'No action planned', 'no change is planned'],
        [null, 'Unknown', "isn't available"]
    ])('shows the status %j as %j and says what it means', async (statusId, label, text) => {
        const wrapper = await mountList([buildErrorGroup('a', { statusId })]);
        expect(wrapper.find('li button').text()).toContain(label);

        await wrapper.find('li button').trigger('click');
        await flushPromises();

        expect(wrapper.find('[data-region="ErrorGroupDetail"]').text()).toContain(text);
    });

    it('shows how often the selected problem happened and every error behind it, its cause last', async () => {
        const wrapper = await mountList([buildErrorGroup('a')]);

        await wrapper.find('li button').trigger('click');
        await flushPromises();

        expect(wrapper.find('li button').attributes('aria-current')).toBe('true');
        const detail = wrapper.find('[data-region="ErrorGroupDetail"]');
        expect(detail.findAll('dt').map((term) => term.text())).toStrictEqual(['Times it happened', 'First happened', 'Last happened']);
        expect(detail.find('dd').text()).toBe('12');
        expect(detail.findAll('ol > li').map((error) => error.findAll('span').map((part) => part.text()))).toStrictEqual([
            ['Something went wrong.', 'dpuse-app.errors.handleRaiseVueError'],
            ['Failed to preview the file.', 'dpuse-connector-dropbox.Connector.previewObject'],
            ['Failed to fetch.', 'TypeError']
        ]);
    });

    it('shows a status that changes while the list is open, without reading the list again', async () => {
        const wrapper = await mountList([buildErrorGroup('a'), buildErrorGroup('b')]);

        announceErrorGroupStatus({ id: 'b', statusId: 'noActionPlanned' });
        await flushPromises();

        const rows = wrapper.findAll('li button').map((row) => row.text());
        expect(rows[0]).toContain('Open');
        expect(rows[1]).toContain('No action planned');
        expect(retrieveErrorGroups).toHaveBeenCalledOnce();
    });

    it('clears the notice of fixed errors as it opens', async () => {
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });

        await mountList([buildErrorGroup('a', { statusId: 'fixed' })]);

        expect(fixedErrorGroupIds.value).toStrictEqual([]);
    });

    it('says there are no issues', async () => {
        const wrapper = await mountList([]);

        expect(wrapper.text()).toContain('No issues in the last 30 days.');
    });

    it('shows a failure in place of the list, and reads again on retry', async () => {
        const wrapper = await mountList(new Error('offline'));
        expect(wrapper.find('li button').exists()).toBe(false);

        vi.mocked(retrieveErrorGroups).mockResolvedValue([buildErrorGroup('a')]);
        await wrapper.findComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
        await flushPromises();

        expect(wrapper.findAll('li button')).toHaveLength(1);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildErrorGroup(id: string, overrides: Partial<ErrorGroup> = {}): ErrorGroup {
    return {
        count: 12,
        errors: [
            { locator: 'dpuse-app.errors.handleRaiseVueError', message: 'Something went wrong.', name: 'AppError' },
            { locator: 'dpuse-connector-dropbox.Connector.previewObject', message: 'Failed to preview the file.', name: 'ConnectorError' },
            { locator: '', message: 'Failed to fetch.', name: 'TypeError' }
        ],
        firstOccurredAt: '2026-12-30T12:00:00.000Z',
        id,
        lastOccurredAt: '2026-12-31T12:00:00.000Z',
        statusId: 'open',
        ...overrides
    };
}

// Mounts the list 400px wide, because jsdom lays nothing out and the panel shows nothing until it has a width. An error
// in place of the groups fails the read.
async function mountList(errorGroups: Error | ErrorGroup[]): Promise<VueWrapper> {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    if (errorGroups instanceof Error) vi.mocked(retrieveErrorGroups).mockRejectedValue(errorGroups);
    else vi.mocked(retrieveErrorGroups).mockResolvedValue(errorGroups);
    const wrapper = mount(ErrorGroupList, { attachTo: document.body });
    await flushPromises();
    return wrapper;
}
