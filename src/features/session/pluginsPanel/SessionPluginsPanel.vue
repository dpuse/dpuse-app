<script setup lang="ts">
// ── External Dependencies & Registrations
import { CableIcon } from '@lucide/vue';
import { useRouter } from 'vue-router';
import { type Component, computed, onBeforeUnmount } from 'vue';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { replaceRouteQuery } from '@/router';
import { t } from '@/state/locale';
import { TEXT } from './SessionPluginsPanel_.json';
import { usePluginsRoute } from '@/features/session/pluginsPanel/usePluginsRoute';
import { usePluginTabs } from '@/features/session/pluginsPanel/usePluginTabs';

// ── Static Components
import ContextList from '@/features/session/pluginsPanel/context/ContextList.vue';
import DialogHeader from '@/components/ui/dialog/DialogHeader.vue';
import HomeIcon from '@/components/icons/HomeIcon.vue';
import PluginList from '@/features/session/pluginsPanel/plugins/PluginList.vue';
import PluginsHome from '@/features/session/pluginsPanel/PluginsHome.vue';
import TabBar from '@/components/ui/TabBar.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const HOME_TAB_ID = 'home';
const TAB_PANELS: Partial<Record<string, Component>> = { contexts: ContextList, [HOME_TAB_ID]: PluginsHome }; // Every other tab lists plugins of one kind, in 'PluginList'.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const router = useRouter();
const pluginTabLocalisedConfigs = usePluginTabs();
const { routeId, routeName, openTab, setRouteId } = usePluginsRoute();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPluginTabLocalisedConfig = computed(
    () =>
        pluginTabLocalisedConfigs.value.find((config) => config.to === routeName.value) ??
        assertDefined(
            pluginTabLocalisedConfigs.value.find((config) => config.id === HOME_TAB_ID),
            "Expected a 'home' entry from usePluginTabs()."
        )
);
const currentTabPanel = computed(() => TAB_PANELS[currentPluginTabLocalisedConfig.value.id] ?? PluginList);
const currentTabPanelProperties = computed(() =>
    currentPluginTabLocalisedConfig.value.id === HOME_TAB_ID
        ? { pluginTabLocalisedConfigs: pluginTabLocalisedConfigs.value }
        : { pluginTabLocalisedConfig: currentPluginTabLocalisedConfig.value }
);
const pluginTabItems = computed(() =>
    pluginTabLocalisedConfigs.value.map((config, index, configs) => ({
        ...config,
        ariaLabel: config.id === HOME_TAB_ID ? t(TEXT, 'home.aria') : undefined, // The home tab shows only an icon.
        isGroupStart: index > 0 && configs[index - 1]?.groupId !== config.groupId, // Divides the home tab, the contexts tab and the capability tabs, as the plugins home divides their cards.
        to: undefined // A tab is a button here, not a link, because a link adds a history entry and Back would then reopen the dialog after it was closed.
    }))
);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// The tab and selection mean nothing once the dialog has closed, so they leave the URL with it.
onBeforeUnmount(() => {
    void replaceRouteQuery(router, { plg: undefined });
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Selecting the current tab again clears its selection, which returns a tab that has drilled into a context to its list.
function handleSelectTab(pluginTabItem: { id: string }): void {
    const pluginTabLocalisedConfig = pluginTabLocalisedConfigs.value.find((config) => config.id === pluginTabItem.id);
    if (pluginTabLocalisedConfig?.to == null) return;
    if (pluginTabItem.id !== currentPluginTabLocalisedConfig.value.id) openTab(pluginTabLocalisedConfig.to);
    else if (routeId.value !== undefined) setRouteId(undefined);
}
</script>

<template>
    <!-- Header ─ Without its own line, because the tab bar below it draws the line under both. -->
    <DialogHeader class="flex-none border-b-transparent" :icon="CableIcon" :title="t(TEXT, 'managePlugins.title')" />

    <!-- The lists and details pad their foot clear of the session button and the pill, which float over a studio screen
         but not over a dialog, so the padding is cut to the page's own. -->
    <div class="flex min-h-0 flex-1 flex-col [--vertical-scroll-bottom-screen-inset:1rem]" data-region="SessionPluginsPanel">
        <!-- Tab Bar -->
        <TabBar :active-id="currentPluginTabLocalisedConfig.id" :aria-label="t(TEXT, 'sections.aria')" :items="pluginTabItems" @select="handleSelectTab">
            <template #default="{ item }">
                <HomeIcon v-if="item.id === HOME_TAB_ID" class="size-5!" :stroke-width="1.5" />
                <div v-else class="text-sm">{{ item.label }}</div>
            </template>
        </TabBar>

        <!-- Body ─ The current tab's panel. Keyed by tab, because the plugin tabs share 'PluginList', whose selection
             would otherwise carry over from one tab to the next. -->
        <component :is="currentTabPanel" :key="currentPluginTabLocalisedConfig.id" v-bind="currentTabPanelProperties" />
    </div>
</template>
