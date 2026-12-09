<script setup lang="ts">
// ── DPUse Framework
import type { LocalisedConfig, PresenterConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { PluginTabConfig } from '@/features/session/pluginsPanel/usePluginTabs';

// ── Static Components
import PluginPanel from '@/features/session/pluginsPanel/plugins/_components/PluginPanel.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { pluginLocalisedConfig, pluginTabLocalisedConfig } = defineProps<{
    pluginLocalisedConfig: LocalisedConfig<PresenterConfig>;
    pluginTabLocalisedConfig: LocalisedConfig<PluginTabConfig>;
}>();
</script>

<template>
    <!-- 'close' reaches 'PluginPanel' by attribute fallthrough, so this must stay single-root. -->
    <PluginPanel is-hideable :plugin-localised-config="pluginLocalisedConfig" :plugin-tab-localised-config="pluginTabLocalisedConfig">
        <!-- TODO -->
    </PluginPanel>
</template>
