<script setup lang="ts">
// ── External Dependencies & Registrations
import { useRouter } from 'vue-router';
import { type Component, computed, onBeforeUnmount } from 'vue';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { provideManageTrail } from '../_manage/manageSection';
import { replaceRouteQuery } from '@/router';
import { t } from '@/state/locale';
import { TEXT } from './SessionPluginsPanel_.json';
import { usePluginsRoute } from '@/features/session/pluginsPanel/usePluginsRoute';
import { usePluginTabs } from '@/features/session/pluginsPanel/usePluginTabs';

// ── Static Components
import ContextList from '@/features/session/pluginsPanel/context/ContextList.vue';
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import PluginList from '@/features/session/pluginsPanel/plugins/PluginList.vue';
import PluginsHome from '@/features/session/pluginsPanel/PluginsHome.vue';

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
const pluginTabItems = computed(() => pluginTabLocalisedConfigs.value.map(({ id, label }) => ({ id, label: id === HOME_TAB_ID ? t(TEXT, 'home.label') : label })));
const currentPluginTabLabel = computed(() => pluginTabItems.value.find((item) => item.id === currentPluginTabLocalisedConfig.value.id)?.label ?? '');
provideManageTrail(() => ({ id: currentPluginTabLocalisedConfig.value.id, label: currentPluginTabLabel.value }));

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
    <ManageList section-id="plugins">
        <ManageListItem
            v-for="item in pluginTabItems"
            :key="item.id"
            :is-current="item.id === currentPluginTabLocalisedConfig.id"
            :label="item.label"
            @select="handleSelectTab(item)"
        />
    </ManageList>

    <ManageHeader />

    <!-- The lists and details pad their foot clear of the session button and the pill, which float over a studio screen
         but not over a dialog, so the padding is cut to the page's own, plus the home indicator's height where the
         dialog is a sheet. -->
    <div class="flex min-h-0 flex-1 flex-col [--vertical-scroll-bottom-screen-inset:calc(1rem+var(--dialog-foot-inset))]" data-region="SessionPluginsPanel">
        <!-- Body ─ The current tab's panel. Keyed by tab, because the plugin tabs share 'PluginList', whose selection
             would otherwise carry over from one tab to the next. -->
        <component :is="currentTabPanel" :key="currentPluginTabLocalisedConfig.id" v-bind="currentTabPanelProperties" />
    </div>
</template>
