// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

// ── DPUse Framework
import { constructNodeError, constructStoreError } from '@dpuse/dpuse-shared';
import type { ContentAuditConfig, DataViewConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { raiseAppFailure } from '@/state/errors';
import { useItemAudit } from '@/features/studio/dataViews/selectItem/useItemAudit';
import { abortDataViewContentAudit, auditDataViewContent, stopDataViewContentAudit } from '@/features/studio/dataViews/_state/dataViews';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/state/errors', async (importOriginal) => ({ ...(await importOriginal<object>()), raiseAppFailure: vi.fn() }));
vi.mock('@/features/studio/dataViews/_state/dataViews', () => ({ abortDataViewContentAudit: vi.fn(), auditDataViewContent: vi.fn(), stopDataViewContentAudit: vi.fn() }));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DATA_VIEW = { connectionId: 'source1' } as DataViewConfig;
const AUDIT = { contentAuditConfig: { recordCount: 2 } as ContentAuditConfig, hasHeaders: false };
const TIMED_AUDIT = { ...AUDIT, contentAuditConfig: { ...AUDIT.contentAuditConfig, duration: expect.any(Number) as number } }; // The audit as handed over, with the time the user waited.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.clearAllMocks();
});

describe('useItemAudit', () => {
    it('audits the data view as the user has it, reports progress, and hands over the result', async () => {
        vi.mocked(auditDataViewContent).mockImplementationOnce((_config, _byteLimit, onProgress) => {
            onProgress(5, 1000, undefined); // A file gives no total.
            return Promise.resolve(AUDIT);
        });
        const handleAudited = vi.fn().mockResolvedValue(null);
        const { audit } = mountAudit(handleAudited);

        await audit.startAudit(2048);

        expect(auditDataViewContent).toHaveBeenCalledWith(DATA_VIEW, 2048, expect.any(Function), true, expect.any(String));
        expect(audit.auditedByteCount.value).toBe(1000);
        expect(audit.auditedRecordCount.value).toBe(5);
        expect(audit.auditTotalRecordCount.value).toBeUndefined();
        expect(audit.auditIsRunning.value).toBe(false);
        expect(handleAudited).toHaveBeenCalledWith(TIMED_AUDIT);
    });

    it('times the audit from its request to its result, whatever duration the connector reports, and ends its running time on the same figure', async () => {
        const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
        vi.mocked(auditDataViewContent).mockImplementationOnce(() => {
            now.mockReturnValue(7000); // The result comes back 6 seconds after the request.
            return Promise.resolve({ ...AUDIT, contentAuditConfig: { ...AUDIT.contentAuditConfig, duration: 3290 } }); // The connector timed only its own part.
        });
        const handleAudited = vi.fn();
        const { audit } = mountAudit(handleAudited);

        await audit.startAudit(undefined);
        now.mockRestore();

        expect(handleAudited).toHaveBeenCalledWith({ ...AUDIT, contentAuditConfig: { ...AUDIT.contentAuditConfig, duration: 6000 } });
        expect(audit.auditElapsedDuration.value).toBe(6000);
    });

    it('shows progress at most ten times a second, however often it is reported, and shows the first report of the next audit', async () => {
        const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
        const reportProgress = (firstRecordCount: number): typeof auditDataViewContent =>
            ((_config, _byteLimit, onProgress) => {
                onProgress(firstRecordCount, 100, undefined);
                now.mockReturnValue(1050);
                onProgress(firstRecordCount + 1, 200, undefined); // Too soon after the last one shown.
                now.mockReturnValue(1100);
                onProgress(firstRecordCount + 2, 300, undefined);
                now.mockReturnValue(1150);
                onProgress(firstRecordCount + 3, 400, undefined); // Too soon again, and the result follows it.
                return Promise.resolve(AUDIT);
            });
        vi.mocked(auditDataViewContent).mockImplementationOnce(reportProgress(1));
        const { audit } = mountAudit(vi.fn());

        await audit.startAudit(undefined);

        expect(audit.auditedRecordCount.value).toBe(3);
        expect(audit.auditedByteCount.value).toBe(300);

        now.mockReturnValue(1160); // The next audit starts within a tenth of a second of the last progress shown.
        vi.mocked(auditDataViewContent).mockImplementationOnce((_config, _byteLimit, onProgress) => {
            onProgress(9, 900, undefined);
            return Promise.resolve(AUDIT);
        });
        await audit.startAudit(undefined);
        now.mockRestore();

        expect(audit.auditedRecordCount.value).toBe(9);
    });

    it("keeps the item's total record count from a store, and forgets it when the next audit starts", async () => {
        vi.mocked(auditDataViewContent).mockImplementationOnce((_config, _byteLimit, onProgress) => {
            onProgress(5, 0, 20);
            return Promise.resolve(AUDIT);
        });
        const { audit } = mountAudit(vi.fn().mockResolvedValue(null));

        await audit.startAudit(undefined);
        expect(audit.auditTotalRecordCount.value).toBe(20);

        vi.mocked(auditDataViewContent).mockResolvedValueOnce(AUDIT);
        await audit.startAudit(undefined);
        expect(audit.auditTotalRecordCount.value).toBeUndefined();
    });

    it('lets the audit check again for a header when the user has not chosen whether there is one', async () => {
        vi.mocked(auditDataViewContent).mockResolvedValueOnce(AUDIT);
        const { audit } = mountAudit(undefined, DATA_VIEW, false);

        await audit.startAudit(undefined);

        expect(auditDataViewContent).toHaveBeenCalledWith(DATA_VIEW, undefined, expect.any(Function), false, expect.any(String));
    });

    it('does nothing with no item to audit', async () => {
        const { audit } = mountAudit(vi.fn(), null);

        await audit.startAudit(undefined);

        expect(auditDataViewContent).not.toHaveBeenCalled();
    });

    it('announces a failed audit', async () => {
        vi.mocked(auditDataViewContent).mockRejectedValueOnce(new Error('Source failed.'));
        const { audit } = mountAudit();

        await audit.startAudit(undefined);

        expect(raiseAppFailure).toHaveBeenCalledOnce();
        expect(audit.auditIsRunning.value).toBe(false);
    });

    it('hands an item in a store another tab has to the caller, rather than announcing a failure', async () => {
        vi.mocked(auditDataViewContent).mockRejectedValueOnce(constructStoreError('heldElsewhere', 'The store is open in another tab or window.', 'test'));
        const handleStoreHeldElsewhere = vi.fn();
        const { audit } = mountAudit(undefined, DATA_VIEW, true, handleStoreHeldElsewhere);

        await audit.startAudit(undefined);

        expect(handleStoreHeldElsewhere).toHaveBeenCalledOnce();
        expect(raiseAppFailure).not.toHaveBeenCalled();
    });

    it('hands an item in a folder the browser must ask about again to the caller, with a retry that audits again', async () => {
        const dataViewConfig = { ...DATA_VIEW, connectionNodeConfig: { folderPath: '/sales/2026' } } as DataViewConfig;
        vi.mocked(auditDataViewContent).mockRejectedValueOnce(constructNodeError('accessNeeded', "Allow DPUse to read 'sales' again.", 'test'));
        vi.mocked(auditDataViewContent).mockResolvedValueOnce(AUDIT);
        const handleAccessNeeded = vi.fn<(folderName: string, retry: () => void) => void>();
        const handleAudited = vi.fn();
        const { audit } = mountAudit(handleAudited, dataViewConfig, true, vi.fn(), handleAccessNeeded);

        await audit.startAudit(2048);
        expect(handleAccessNeeded).toHaveBeenCalledWith('sales', expect.any(Function));
        expect(raiseAppFailure).not.toHaveBeenCalled();
        handleAccessNeeded.mock.calls[0]?.[1]();
        await vi.waitFor(() => {
            expect(handleAudited).toHaveBeenCalledWith(TIMED_AUDIT);
        });

        expect(vi.mocked(auditDataViewContent).mock.calls[1]?.[1]).toBe(2048); // Again to the same limit.
    });

    it('keeps what a stopped audit read', async () => {
        vi.mocked(stopDataViewContentAudit).mockResolvedValue();
        vi.mocked(auditDataViewContent).mockResolvedValueOnce(AUDIT);
        const handleAudited = vi.fn();
        const { audit } = mountAudit(handleAudited);

        const started = audit.startAudit(undefined);
        audit.stopAudit();
        await started;

        expect(stopDataViewContentAudit).toHaveBeenCalledWith('source1', vi.mocked(auditDataViewContent).mock.calls[0]?.[4]); // Only the audit this request started.
        expect(abortDataViewContentAudit).not.toHaveBeenCalled();
        expect(handleAudited).toHaveBeenCalledWith(TIMED_AUDIT);
    });

    it('treats an aborted audit as neither a result nor a failure', async () => {
        vi.mocked(abortDataViewContentAudit).mockResolvedValue();
        vi.mocked(auditDataViewContent).mockRejectedValueOnce(new Error('Aborted.'));
        const handleAudited = vi.fn();
        const { audit } = mountAudit(handleAudited);

        const started = audit.startAudit(undefined);
        audit.abortAudit();
        await started;

        expect(abortDataViewContentAudit).toHaveBeenCalledWith('source1', vi.mocked(auditDataViewContent).mock.calls[0]?.[4]); // Only the audit this request started.
        expect(raiseAppFailure).not.toHaveBeenCalled();
        expect(handleAudited).not.toHaveBeenCalled();
    });

    it('aborts a running audit on leaving', () => {
        vi.mocked(abortDataViewContentAudit).mockResolvedValue();
        vi.mocked(auditDataViewContent).mockReturnValueOnce(new Promise(() => null));
        const { audit, unmount } = mountAudit();

        void audit.startAudit(undefined);
        unmount();

        expect(abortDataViewContentAudit).toHaveBeenCalledWith('source1', vi.mocked(auditDataViewContent).mock.calls[0]?.[4]); // Only the audit this request started.
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function renderNothing(): ReturnType<typeof h> {
    return h('div');
}

function mountAudit(
    handleAudited = vi.fn().mockResolvedValue(null),
    dataViewConfig: DataViewConfig | null = DATA_VIEW,
    headersAreChosen = true,
    handleStoreHeldElsewhere = vi.fn(),
    handleAccessNeeded = vi.fn()
): {
    audit: ReturnType<typeof useItemAudit>;
    unmount: () => void;
} {
    let audit: ReturnType<typeof useItemAudit> | undefined;
    const wrapper = mount(
        defineComponent({
            setup() {
                audit = useItemAudit(
                    () => dataViewConfig ?? undefined,
                    handleAudited,
                    () => headersAreChosen,
                    handleStoreHeldElsewhere,
                    handleAccessNeeded
                );
                return renderNothing;
            }
        })
    );
    return {
        audit: assertDefined(audit),
        unmount: (): void => {
            wrapper.unmount();
        }
    };
}
