<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── DPUse Framework
import { localiseConfigs } from '@dpuse/dpuse-shared';
import type { ContextConfig, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { PluginTabConfig } from '@/features/session/pluginsPanel/usePluginTabs';
import { TEXT } from './ContextList_.json';
import { useCardRowHeight } from '@/components/ui/config/configCard';
import { useManageTrailLevel } from '@/features/session/_manage/manageSection';
import { usePluginsSelection } from '../usePluginsSelection';
import { contextConfigs, contextConfigStatus } from '@/state/configs';
import { localeId, t } from '@/state/locale';

// ── Static Components
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ContextModelList from './ContextModelList.vue';
import GridDetailPanel from '@/components/ui/grid/GridDetailPanel.vue';
import RetrievalGate from '@/components/ui/RetrievalGate.vue';
import SelectPlaceholder from '@/components/ui/placeholder/SelectPlaceholder.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { pluginTabLocalisedConfig } = defineProps<{ pluginTabLocalisedConfig: LocalisedConfig<PluginTabConfig> }>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Cards here carry no badges or actions, so they are one row.
const cardRowHeight = useCardRowHeight(false);

const contextLocalisedConfigs = computed(() => localiseConfigs<ContextConfig>(contextConfigs.value, localeId.value, true)); // Derived, so a language switch re-localises.
const {
    activeItem: selectedContextLocalisedConfig,
    dataSource: contextLocalisedConfigsDataSource,
    selectItem
} = usePluginsSelection(contextLocalisedConfigs, () => contextConfigStatus.value.typeId !== 'pending');
// The open context is a crumb in the dialog's trail, and the crumb before it leads back to the list of contexts.
useManageTrailLevel(
    1,
    () => selectedContextLocalisedConfig.value && { id: selectedContextLocalisedConfig.value.id, label: selectedContextLocalisedConfig.value.label },
    () => {
        if (selectedContextLocalisedConfig.value) selectItem(selectedContextLocalisedConfig.value); // Selecting the open context again closes it and its model.
    }
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectContext(localisedConfig: LocalisedConfig<ContextConfig>): void {
    selectItem(localisedConfig);
}
</script>

<template>
    <RetrievalGate :status="contextConfigStatus">
        <!-- Selected Context ─ Its areas and models take the place of the list of contexts, because a context holds too
             much to show beside the list. Keyed so each context starts with no model selected. -->
        <ContextModelList v-if="selectedContextLocalisedConfig" :key="selectedContextLocalisedConfig.id" :context-localised-config="selectedContextLocalisedConfig" />

        <!-- Contexts ─ A context with no icon of its own shows the Context tab's icon. -->
        <GridDetailPanel v-else class="min-h-0 flex-1" :data-source="contextLocalisedConfigsDataSource" is-detail-resizable :row-height="cardRowHeight">
            <template #item="{ item }">
                <ConfigCard
                    :config="item"
                    :icon="item.icon ?? pluginTabLocalisedConfig.icon"
                    :icon-dark="item.icon == null ? pluginTabLocalisedConfig.iconDark : item.iconDark"
                    @click="handleSelectContext(item)"
                />
            </template>

            <template #no-selection>
                <SelectPlaceholder :message="t(TEXT, 'selectContext.text')" />
            </template>
        </GridDetailPanel>
    </RetrievalGate>
</template>
