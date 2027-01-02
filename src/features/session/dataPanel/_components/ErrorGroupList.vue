<script setup lang="ts">
// Shows the errors the user met, with the same problem listed once however often it happened, beside the selected one's
// detail. Each has the status of its fix, so the user can see whether a problem they met is still open. The API groups
// this user's errors from its own database, which keeps a copy of each status set in Better Stack.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, ref, shallowRef, watch } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { ErrorGroupItem } from './ErrorGroupDetail.vue';
import { TEXT } from './ErrorGroupList_.json';
import { useManageTrailLevel } from '@/features/session/_manage/manageSection';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { clearFixedErrorGroups, type ErrorGroupStatusId, latestErrorGroupStatusChange } from '@/state/errorGroups';
import { type ErrorGroup, retrieveErrorGroups } from '../_telemetryQuery';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorGroupDetail from './ErrorGroupDetail.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import MasterDetailPanel from '@/components/ui/MasterDetailPanel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import Tag from '@/components/ui/Tag.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const STATUS_CONFIGS: Record<ErrorGroupStatusId | 'unknown', { color?: 'danger' | 'success' | 'warning'; labelKey: keyof typeof TEXT; textKey: keyof typeof TEXT }> = {
    fixed: { color: 'success', labelKey: 'status.fixed.label', textKey: 'status.fixed.text' },
    noActionPlanned: { labelKey: 'status.noActionPlanned.label', textKey: 'status.noActionPlanned.text' },
    open: { color: 'warning', labelKey: 'status.open.label', textKey: 'status.open.text' },
    recurred: { color: 'danger', labelKey: 'status.recurred.label', textKey: 'status.recurred.text' },
    unknown: { labelKey: 'status.unknown.label', textKey: 'status.unknown.text' }
};

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Error Groups ─ Read once as the list opens. A status that changes after that is sent to a signed-in user.
const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadErrorGroups,
    isLoading: errorGroupsAreLoading,
    state: errorGroups
} = useAsyncState(retrieveErrorGroups, undefined, {
    onError: (error) => {
        retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your issues.', 'dpuse-app.ErrorGroupList.loadErrorGroups', { cause: error }));
    },
    onSuccess: () => {
        retrievalFailure.value = undefined;
    }
});
const errorGroupItems = computed<ErrorGroupItem[]>(() => (errorGroups.value ?? []).map((errorGroup) => constructErrorGroupItem(errorGroup)));

// ── Selection
const selectedItemId = ref<string>();
const selectedItem = computed(() => errorGroupItems.value.find((item) => item.id === selectedItemId.value));
// The open error is a crumb in the dialog's trail, and the crumb before it closes the error.
useManageTrailLevel(
    1,
    () => (selectedItem.value == null ? undefined : { id: selectedItem.value.id, label: selectedItem.value.label }),
    () => {
        selectedItemId.value = undefined;
    }
);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

clearFixedErrorGroups(); // The list shows which errors are fixed, so the notice has nothing more to say.

watch(latestErrorGroupStatusChange, (statusChange) => {
    if (!statusChange) return;
    errorGroups.value = errorGroups.value?.map((errorGroup) => (errorGroup.id === statusChange.id ? { ...errorGroup, statusId: statusChange.statusId } : errorGroup));
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadErrorGroups();
}

function handleSelectItem(itemId: string, openDetail: () => void): void {
    selectedItemId.value = itemId;
    openDetail(); // Shows the detail again when the user closed it and selects the same error.
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A group is named by the DPUse error nearest its root cause. What the user met first is often too general to tell two
// problems apart, and a browser's own message rarely says what DPUse was doing.
function constructErrorGroupItem({ count, errors, firstOccurredAt, id, lastOccurredAt, statusId }: ErrorGroup): ErrorGroupItem {
    const namingError = errors.findLast((error) => error.locator !== '') ?? errors.at(-1);
    const { color, labelKey, textKey } = STATUS_CONFIGS[statusId ?? 'unknown'];
    const countText = new Intl.NumberFormat(formatLocaleId.value).format(count);
    const lastTimeText = formatTime(lastOccurredAt);
    return {
        countText,
        errors,
        firstTimeText: formatTime(firstOccurredAt),
        id,
        label: namingError?.message ?? t(TEXT, 'unnamed.label'),
        lastTimeText,
        status: { color, label: t(TEXT, labelKey), text: t(TEXT, textKey) },
        summaryText: t(TEXT, count === 1 ? 'summary.one.text' : 'summary.other.text', { count: countText, time: lastTimeText })
    };
}

function formatTime(time: string): string {
    return new Intl.DateTimeFormat(formatLocaleId.value, { day: 'numeric', hour: '2-digit', minute: '2-digit', month: 'short' }).format(new Date(time));
}
</script>

<template>
    <div class="flex flex-[1_0_auto] flex-col gap-y-3" data-region="ErrorGroupList">
        <p class="px-4 text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>

        <BusyBar v-if="errorGroupsAreLoading && !errorGroups" class="mx-4" />
        <ErrorNotice v-else-if="retrievalFailure" class="mx-4" :failures="[retrievalFailure]" @retry="handleRetry" />

        <!-- Errors ─ The list beside the selected error's detail, or under it as a sheet on a narrow screen. The empty
             'detail-summary' slot is what makes the detail a sheet there. -->
        <MasterDetailPanel v-else class="min-h-0 flex-[1_0_20rem] border-t border-separator" :selected-item="selectedItem">
            <template #master="{ openDetail }">
                <p v-if="errorGroupItems.length === 0" class="px-4 pt-3 text-sm">{{ t(TEXT, 'none.text') }}</p>

                <ScrollArea
                    v-else
                    class="flex-1"
                    parent-can-scroll
                    :scroll-area-padding-bottom="24"
                    :scroll-area-padding-left="8"
                    :scroll-area-padding-right="8"
                    :scroll-area-padding-top="4"
                >
                    <!-- 'contain-inline-size' stops a long name widening the list, which would push the statuses out of view. -->
                    <ul :aria-label="t(TEXT, 'list.aria')" class="contain-inline-size">
                        <li v-for="item in errorGroupItems" :key="item.id">
                            <button
                                :aria-current="item.id === selectedItemId ? 'true' : undefined"
                                class="flex w-full flex-col gap-y-1 rounded-md p-2 text-left text-sm focus-visible:-outline-offset-2"
                                :class="item.id === selectedItemId ? 'state-selected hover:state-selected-hover' : 'hover:state-hover-row'"
                                type="button"
                                @click="handleSelectItem(item.id, openDetail)"
                            >
                                <span class="flex w-full items-center gap-x-3">
                                    <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
                                    <Tag class="flex-none" :color="item.status.color" :text="item.status.label" />
                                </span>
                                <span class="w-full truncate text-muted">{{ item.summaryText }}</span>
                            </button>
                        </li>
                    </ul>
                </ScrollArea>
            </template>

            <template #detail="{ item }">
                <ErrorGroupDetail :error-group-item="item" />
            </template>
            <template #detail-summary />
            <template #no-selection>
                <p class="text-center text-sm text-muted">{{ t(TEXT, 'noSelection.text') }}</p>
            </template>
        </MasterDetailPanel>
    </div>
</template>
