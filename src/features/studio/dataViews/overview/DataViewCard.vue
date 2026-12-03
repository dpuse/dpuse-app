<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── DPUse Framework
import type { DataViewConfig, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { Action } from '@/components/ui/config/configCard';
import { t } from '@/state/locale';
import { TEXT } from './DataViewCard_.json';
import { COMPLETE_AMOUNT_COLOR_CLASS, formatStatusPercentage, PART_AMOUNT_COLOR_CLASS } from '@/features/studio/dataViews/_components/_statusBar';
import { constructDataViewSteps, type DataViewConnection } from '@/features/studio/dataViews/_state/dataViewSummary';
import { isDataViewLoaded, resolveDataViewStore } from '@/features/studio/dataViews/_state/dataViewStore';

// ── Static Components
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import DataViewSource from '@/features/studio/dataViews/_components/DataViewSource.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { dataViewConnection, dataViewLocalisedConfig } = defineProps<{
    dataViewConnection: DataViewConnection | undefined; // Undefined until a connection is chosen.
    dataViewLocalisedConfig: LocalisedConfig<DataViewConfig>;
}>();
const emit = defineEmits<{ open: [] }>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Progress ─ The description is read after the open action's name, so screen readers hear how far the data view
// has got.
const steps = computed(() => constructDataViewSteps(dataViewLocalisedConfig));
const progressDescription = computed(() => {
    const done = steps.value.filter((step) => step.state === 'done').length;
    return done === steps.value.length ? t(TEXT, 'progress.complete.text') : t(TEXT, 'progress.text', { done, total: steps.value.length });
});

// ── Audit ─ How much of the item the audit read, measured against the item's size. An item with no size, such as a
// table in a store, cannot be measured, so a part audit of one is described in words instead of a meter.
const auditMeter = computed(() => {
    const auditConfig = dataViewLocalisedConfig.contentAuditConfig;
    if (auditConfig == null) return { isComplete: false, percentage: 0, valueText: t(TEXT, 'audit.none.text') };
    if (auditConfig.isComplete) return { isComplete: true, percentage: 100, valueText: t(TEXT, 'audit.complete.text') };
    const itemSize = dataViewLocalisedConfig.connectionNodeConfig?.size ?? 0;
    if (itemSize === 0 || auditConfig.byteCount === 0) return;
    const percentage = Math.min((auditConfig.byteCount / itemSize) * 100, 100); // Capped, because the item can have shrunk since the audit.
    return { isComplete: false, percentage, valueText: t(TEXT, 'audit.part.text', { percentage: formatStatusPercentage(percentage) }) };
});

// ── Store ─ Where the records are loaded, and whether they are there yet.
const store = computed(() => ({ ...resolveDataViewStore(dataViewLocalisedConfig), isLoaded: isDataViewLoaded(dataViewLocalisedConfig, false) }));

// ── Actions
const actions = computed((): Action<DataViewConfig>[] => [
    {
        typeId: 'open',
        description: progressDescription.value,
        label: t(TEXT, 'open.label', { name: dataViewLocalisedConfig.label }),
        onClick: (): void => {
            emit('open');
        }
    }
]);
</script>

<template>
    <!-- '@click', '@category-click', 'selected', 'is-inert' and 'detail-line-count' reach 'ConfigCard' by attribute
         fallthrough, so this must stay single-root. The details are four lines: the connection, the folder, the item and
         the store. -->
    <ConfigCard :actions="actions" :category-label="dataViewConnection?.categoryLabel" :config="dataViewLocalisedConfig" hides-icon>
        <template #details>
            <DataViewSource
                :connection-id="dataViewLocalisedConfig.connectionId"
                :connection-node-config="dataViewLocalisedConfig.connectionNodeConfig"
                :data-format-id="dataViewLocalisedConfig.readingConfig?.dataFormatId"
                :data-view-connection="dataViewConnection"
                is-folder-line-shown
                :item-type-id="dataViewConnection?.itemTypeId"
                :store="store"
            />
        </template>

        <!-- Audit ─ The connection and item lines show the first two steps, so only the audit is left to show. A meter
             along the bottom edge, green when the whole item was audited and blue for part of it, as in the audit's status
             bar. Any amount keeps a minimum width, so a sliver of a large item is still visible. An item with no size
             says it was partly audited instead. -->
        <template v-if="auditMeter" #edge>
            <div
                :aria-label="t(TEXT, 'audit.aria')"
                aria-valuemax="100"
                aria-valuemin="0"
                :aria-valuenow="Math.round(auditMeter.percentage)"
                :aria-valuetext="auditMeter.valueText"
                class="absolute inset-x-0 bottom-0 h-0.75 bg-separator/50"
                role="meter"
            >
                <div
                    class="h-full"
                    :class="[auditMeter.isComplete ? COMPLETE_AMOUNT_COLOR_CLASS : PART_AMOUNT_COLOR_CLASS, { 'min-w-0.75': auditMeter.percentage > 0 }]"
                    :style="{ width: `${auditMeter.percentage}%` }"
                />
            </div>
        </template>
        <template v-else #note>{{ t(TEXT, 'audit.pending.text') }}</template>
    </ConfigCard>
</template>
