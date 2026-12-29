<script setup lang="ts">
// ── External Dependencies & Registrations
import { type Component, computed, type ShallowRef } from 'vue';

// ── DPUse Framework
import { localiseConfigs, type LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './PluginList_.json';
import { useCardRowHeight } from '@/components/ui/config/configCard';
import { useManageTrailLevel } from '@/features/session/_manage/manageSection';
import { usePluginsSelection } from '../usePluginsSelection';
import { assertDefined, defineLazyComponent } from '@/utilities/index.ts';
import { configStatus, connectorConfigs, cookbookConfigs, presenterConfigs, toolConfigs } from '@/state/configs';
import { localeId, t } from '@/state/locale';
import type { PluginConfig, PluginTabConfig } from '@/features/session/pluginsPanel/usePluginTabs';

// ── Static Components
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import GridDetailPanel from '@/components/ui/grid/GridDetailPanel.vue';
import RetrievalGate from '@/components/ui/RetrievalGate.vue';
import SelectPlaceholder from '@/components/ui/placeholder/SelectPlaceholder.vue';

// ── Dynamic Components
const PluginConnectorPanel = defineLazyComponent(() => import('@/features/session/pluginsPanel/plugins/PluginConnectorPanel.vue'), 'PluginConnectorPanel');
const PluginCookbookPanel = defineLazyComponent(() => import('@/features/session/pluginsPanel/plugins/PluginCookbookPanel.vue'), 'PluginCookbookPanel');
const PluginPresenterPanel = defineLazyComponent(() => import('@/features/session/pluginsPanel/plugins/PluginPresenterPanel.vue'), 'PluginPresenterPanel');
const PluginToolPanel = defineLazyComponent(() => import('@/features/session/pluginsPanel/plugins/PluginToolPanel.vue'), 'PluginToolPanel');

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TAB_CONFIGS: Partial<Record<string, { configs: ShallowRef<PluginConfig[]>; panel: Component; selectKey: keyof typeof TEXT }>> = {
    connectors: { configs: connectorConfigs, panel: PluginConnectorPanel, selectKey: 'selectConnector.text' },
    cookbooks: { configs: cookbookConfigs, panel: PluginCookbookPanel, selectKey: 'selectCookbook.text' },
    presenters: { configs: presenterConfigs, panel: PluginPresenterPanel, selectKey: 'selectPresenter.text' },
    tools: { configs: toolConfigs, panel: PluginToolPanel, selectKey: 'selectTool.text' }
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { pluginTabLocalisedConfig } = defineProps<{ pluginTabLocalisedConfig: LocalisedConfig<PluginTabConfig> }>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Cards here carry no badges or actions, so they are one row.
const cardRowHeight = useCardRowHeight(false);

const pluginLocalisedConfigs = computed(() => localiseConfigs<PluginConfig>(tabActiveConfig.value.configs.value, localeId.value, true)); // Derived, so a language switch re-localises.
const tabActiveConfig = computed(() => assertDefined(TAB_CONFIGS[pluginTabLocalisedConfig.id], `Expected a plugin tab config with id '${pluginTabLocalisedConfig.id}'.`));
const {
    activeItem: pluginLocalisedConfigActive,
    dataSource: pluginLocalisedConfigsDataSource,
    selectItem
} = usePluginsSelection(pluginLocalisedConfigs, () => configStatus.value.typeId !== 'pending');
// The open plugin is a crumb in the dialog's trail, and the crumb before it closes the plugin.
useManageTrailLevel(
    1,
    () => pluginLocalisedConfigActive.value && { id: pluginLocalisedConfigActive.value.id, label: pluginLocalisedConfigActive.value.label },
    () => {
        if (pluginLocalisedConfigActive.value) selectItem(pluginLocalisedConfigActive.value); // Selecting the open plugin again closes it.
    }
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectPlugin(localisedConfig: LocalisedConfig<PluginConfig>): void {
    selectItem(localisedConfig);
}
</script>

<template>
    <RetrievalGate :status="configStatus">
        <GridDetailPanel
            :selected-item="pluginLocalisedConfigActive"
            class="min-h-0 flex-1"
            :data-source="pluginLocalisedConfigsDataSource"
            is-detail-resizable
            :row-height="cardRowHeight"
        >
            <template #item="{ item }">
                <ConfigCard :config="item" :selected="item.id === pluginLocalisedConfigActive?.id" @click="handleSelectPlugin(item)" />
            </template>

            <template #detail="{ item, close }">
                <component :is="tabActiveConfig.panel" :plugin-localised-config="item" :plugin-tab-localised-config="pluginTabLocalisedConfig" @close="close" />
            </template>

            <template #no-selection>
                <SelectPlaceholder :message="t(TEXT, tabActiveConfig.selectKey)" />
            </template>
        </GridDetailPanel>
    </RetrievalGate>
</template>
