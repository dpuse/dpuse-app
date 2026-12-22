<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── DPUse Framework
import { localiseReference } from '@dpuse/dpuse-shared';
import type { ComponentBaseConfig, ContextConfig, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { GRID_DETAIL_MASTER_LIST_WIDTH } from '@/components/ui/grid/gridDetail';
import type { GridListItem } from './_context';
import type { TaskTrailContent } from '@/components/ui/taskTrail';
import { TEXT } from './ContextModelList_.json';
import { usePluginsRoute } from '../usePluginsRoute';
import { usePluginsSelection } from '../usePluginsSelection';
import { localeId, t } from '@/state/locale';

// ── Static Components
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ContextModelPanel from './ContextModelPanel.vue';
import GridDetailPanel from '@/components/ui/grid/GridDetailPanel.vue';
import SelectPlaceholder from '@/components/ui/placeholder/SelectPlaceholder.vue';
import TaskTrail from '@/components/ui/TaskTrail.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { contextLocalisedConfig } = defineProps<{ contextLocalisedConfig: LocalisedConfig<ContextConfig> }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { openTab } = usePluginsRoute();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Leads back to the list of contexts, as the Context tab does when selected again.
const trail = computed((): TaskTrailContent => ({
    items: [
        {
            id: 'contexts',
            label: t(TEXT, 'contexts.label'),
            select: (): void => {
                openTab('contexts');
            }
        },
        { id: contextLocalisedConfig.id, label: contextLocalisedConfig.label }
    ],
    label: t(TEXT, 'trail.aria')
}));

const modelReferencesByArea = computed<GridListItem<LocalisedConfig<ComponentBaseConfig>>[]>(() => {
    const items: GridListItem<LocalisedConfig<ComponentBaseConfig>>[] = [];
    const areaReferences = contextLocalisedConfig.areas;
    for (const areaReference of areaReferences) {
        items.push({ id: areaReference.id, isHeader: true, label: localiseReference(areaReference, localeId.value).label });
        for (const modelReference of areaReference.models) {
            const modelReferenceLocalised = localiseReference(modelReference, localeId.value);
            items.push({ ...modelReferenceLocalised, isHeader: false });
        }
    }
    return items;
});
const {
    activeItem: activeModelReference,
    dataSource: modelReferencesByAreaDataSource,
    selectItem
} = usePluginsSelection(
    modelReferencesByArea,
    () => true, // The context has already been retrieved, so its list is complete.
    (item) => !item.isHeader,
    'modelId'
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectModel(modelReference: GridListItem<LocalisedConfig<ComponentBaseConfig>>): void {
    selectItem(modelReference);
}
</script>

<template>
    <div class="flex min-h-0 flex-1 flex-col">
        <div class="flex h-10 flex-none items-center border-b border-separator px-page text-sm">
            <TaskTrail class="min-w-0 flex-1" v-bind="trail" />
        </div>

        <GridDetailPanel
            :selected-item="activeModelReference"
            class="min-h-0 flex-1"
            :data-source="modelReferencesByAreaDataSource"
            :is-compact="true"
            :max-grid-width="GRID_DETAIL_MASTER_LIST_WIDTH"
        >
            <template #item="{ item }">
                <!-- Area Label ─ A group label, as in the app's option lists: small and muted, with a line above it that
                     divides its models from the area before. The first area has no line. -->
                <div
                    v-if="item.isHeader"
                    class="mt-1.5 flex h-[calc(100%-0.375rem)] items-end pb-0.5 pl-2 text-left text-xs font-medium text-muted"
                    :class="{ 'border-t border-separator': item.id !== modelReferencesByArea[0]?.id }"
                >
                    {{ item.label }}
                </div>
                <ConfigCard v-else :is-compact="true" :config="item" :selected="item.id === activeModelReference?.id" @click="handleSelectModel(item)" />
            </template>

            <template #detail="{ item, close }">
                <!-- Headers are never selectable, so 'v-if' always passes; it is here to narrow the row's type. Keyed
                     so each model starts from a fresh panel, rather than showing the previous model's content and open
                     rows while it loads. -->
                <ContextModelPanel v-if="!item.isHeader" :key="item.id" :model-reference="item" @close="close" />
            </template>

            <template #no-selection>
                <SelectPlaceholder :message="t(TEXT, 'selectFocus.text')" />
            </template>
        </GridDetailPanel>
    </div>
</template>
