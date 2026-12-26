// ── External Dependencies & Registrations
import { useIntervalFn } from '@vueuse/core';
import { onBeforeUnmount, type Ref, ref } from 'vue';

// ── DPUse Framework
import { AppError, findStoreErrorId } from '@dpuse/dpuse-shared';
import type { AuditObjectContentResult, DataViewConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { findAccessNeededFolderName } from '@/features/studio/dataViews/_localFolders';
import { raiseAppFailure } from '@/state/errors';
import { abortDataViewContentAudit, auditDataViewContent, stopDataViewContentAudit } from '@/features/studio/dataViews/_state/dataViews';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface ItemAudit {
    abortAudit: () => void;
    auditedByteCount: Ref<number>;
    auditedRecordCount: Ref<number>;
    auditElapsedDuration: Ref<number>;
    auditIsRunning: Ref<boolean>;
    auditTotalRecordCount: Ref<number | undefined>; // The records in the item, from a store, which counts them as the audit starts.
    startAudit: (byteLimit: number | undefined) => Promise<void>;
    stopAudit: () => void;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PROGRESS_INTERVAL_MS = 100; // Progress is shown at most ten times a second, which still reads as a smooth count.

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// Runs an audit of the item on screen, from its start to 'byteLimit' or its end. The caller gives the data view as the user
// has it, so an item not yet saved can be audited, and decides where the result goes. Stopping keeps what was read so far.
// Leaving aborts the audit and drops its result, rather than letting it run on unseen. 'areHeadersChosen' says whether the
// user chose if there is a header, so the audit only checks again for one that was detected as absent. An item in a store
// another tab has is not a failure, so the caller shows it with 'handleStoreHeldElsewhere'. Nor is an item in a folder the
// browser must ask about again, which the caller shows with 'handleAccessNeeded', and which runs the audit again once the
// user allows access.
export function useItemAudit(
    constructDataViewConfig: () => DataViewConfig | undefined,
    handleAudited: (auditResult: AuditObjectContentResult) => void,
    areHeadersChosen: () => boolean,
    handleStoreHeldElsewhere: () => void,
    handleAccessNeeded: (folderName: string, retry: () => void) => void
): ItemAudit {
    const auditIsRunning = ref(false);
    const auditIsAborted = ref(false);
    const auditedByteCount = ref(0);
    const auditedRecordCount = ref(0);
    const auditTotalRecordCount = ref<number>();
    const auditElapsedDuration = ref(0);
    const auditStartedAt = ref(0);
    const auditedConnectionId = ref<string>();
    const auditRequestId = ref<string>(); // Names the running audit, so stopping or aborting it touches nothing else.
    let progressShownAt = -Infinity; // When progress was last shown. Before any time, so the first report of an audit always shows.
    const wasAuditAborted = (): boolean => auditIsAborted.value; // Read through a function, because 'abortAudit' sets it while the audit is awaited.

    async function startAudit(byteLimit: number | undefined): Promise<void> {
        const dataViewConfig = constructDataViewConfig();
        if (dataViewConfig == null || auditIsRunning.value) return;

        auditIsRunning.value = true;
        auditIsAborted.value = false;
        auditedByteCount.value = 0;
        auditedRecordCount.value = 0;
        auditTotalRecordCount.value = undefined;
        auditElapsedDuration.value = 0;
        auditStartedAt.value = performance.now();
        progressShownAt = -Infinity;
        auditedConnectionId.value = dataViewConfig.connectionId;
        auditRequestId.value = crypto.randomUUID();
        try {
            const auditResult = await auditDataViewContent(
                dataViewConfig,
                byteLimit,
                (recordCount, byteCount, totalRecordCount) => {
                    // An item read over the network reports progress thousands of times, once for each piece that
                    // arrives. Showing every one redraws the panel each time, which kept the app seconds behind the
                    // audit and its result waiting behind the progress still to be shown. The rest are passed over,
                    // because each report holds the totals so far and the result replaces them all.
                    const now = performance.now();
                    if (now - progressShownAt < PROGRESS_INTERVAL_MS) return;
                    progressShownAt = now;
                    auditedByteCount.value = byteCount;
                    auditedRecordCount.value = recordCount;
                    auditTotalRecordCount.value = totalRecordCount;
                },
                areHeadersChosen(),
                auditRequestId.value
            );
            if (wasAuditAborted()) return;
            // The audit's duration is the time the user waited, taken with the clock the status counted with, so the last
            // time shown while auditing and the time shown when it ends agree. The connector's own duration starts once
            // the worker has the connector ready and ends before the result comes back, so it leaves that time out. The
            // connector's parts are kept, and the data view's document puts the rest of the duration down to 'Other'.
            const duration = performance.now() - auditStartedAt.value;
            auditElapsedDuration.value = duration;
            handleAudited({ ...auditResult, contentAuditConfig: { ...auditResult.contentAuditConfig, duration } });
        } catch (error) {
            if (wasAuditAborted()) return;
            if (findStoreErrorId(error) === 'heldElsewhere') {
                handleStoreHeldElsewhere();
                return;
            }
            const folderName = findAccessNeededFolderName(error, dataViewConfig.connectionNodeConfig?.folderPath ?? '');
            if (folderName != null) {
                handleAccessNeeded(folderName, () => void startAudit(byteLimit));
                return;
            }
            raiseAppFailure(new AppError('Failed to audit this item.', 'dpuse-app.useItemAudit.startAudit', { data: { typeId: 'handled' }, cause: error }));
        } finally {
            auditIsRunning.value = false;
        }
    }

    function stopAudit(): void {
        if (!auditIsRunning.value || auditedConnectionId.value == null || auditRequestId.value == null) return;
        void stopDataViewContentAudit(auditedConnectionId.value, auditRequestId.value).catch((error: unknown) => {
            raiseAppFailure(new AppError('Failed to stop the audit.', 'dpuse-app.useItemAudit.stopAudit', { data: { typeId: 'handled' }, cause: error }));
        });
    }

    function abortAudit(): void {
        if (!auditIsRunning.value || auditedConnectionId.value == null || auditRequestId.value == null) return;
        auditIsAborted.value = true;
        void abortDataViewContentAudit(auditedConnectionId.value, auditRequestId.value).catch((error: unknown) => {
            raiseAppFailure(new AppError('Failed to abort the audit.', 'dpuse-app.useItemAudit.abortAudit', { data: { typeId: 'handled' }, cause: error }));
        });
    }

    useIntervalFn(() => {
        if (auditIsRunning.value) auditElapsedDuration.value = performance.now() - auditStartedAt.value;
    }, PROGRESS_INTERVAL_MS); // As often as progress is shown, so the time, shown to hundredths of a second, counts up with the records.

    onBeforeUnmount(abortAudit);

    return { abortAudit, auditedByteCount, auditedRecordCount, auditElapsedDuration, auditIsRunning, auditTotalRecordCount, startAudit, stopAudit };
}
