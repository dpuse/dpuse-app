<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';
import { useRoute } from 'vue-router';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { navigationPendingDepth } from '@/router';
import { t } from '@/state/locale';
import { TEXT } from './SetupLayout_.json';
import { useSetupOptions } from './useSetupOptions';
import { useSetupRoute } from './useSetupRoute';

// ── Static Components
import ComponentLoadingSpinner from '@/components/ui/placeholder/ComponentLoadingSpinner.vue';
import HomeIcon from '@/components/icons/HomeIcon.vue';
import StudioHeader from '@/features/studio/_components/StudioHeader.vue';
import StudioLayout from '@/features/studio/_components/StudioLayout.vue';
import TabBar from '@/components/ui/TabBar.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const route = useRoute();
const setupOptionLocalisedConfigs = useSetupOptions();
const { routeId, routeName, setRouteId } = useSetupRoute();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const activeSetupOptionLocalisedConfig = computed(
    () =>
        setupOptionLocalisedConfigs.value.find((config) => config.to === routeName.value) ??
        assertDefined(
            setupOptionLocalisedConfigs.value.find((config) => config.id === 'home'),
            "Expected a 'home' entry from useSetupOptions()."
        )
);
const setupOptionPanelIsLoading = computed(() => navigationPendingDepth.value === 1); // Depth 1 is this layout's own child route (the active tab's panel); true only past the spinner delay, not the whole navigation.
const setupTabItems = computed(() =>
    setupOptionLocalisedConfigs.value.map((config, index, configs) => ({
        ...config,
        ariaLabel: config.id === 'home' ? t(TEXT, 'home.aria') : undefined, // The home tab shows only an icon.
        isGroupStart: index > 0 && configs[index - 1]?.groupId !== config.groupId, // Divides the home tab, the contexts tab and the capability tabs, as the plugins home divides their cards.
        to: config.to == null ? undefined : { name: config.to, query: route.query }
    }))
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectTab(setupTabItem: { id: string }): void {
    if (setupTabItem.id !== activeSetupOptionLocalisedConfig.value.id || routeId.value === undefined) return; // Exit if setup option id has changed or route context/plugin id is undefined.
    setRouteId(undefined); // Active tab clicked again - remove context/plugin id from path to clear active selection.
}
</script>

<template>
    <StudioLayout>
        <!-- Header -->
        <StudioHeader :title="t(TEXT, 'manageSetup.title')" />

        <!-- Tab Bar -->
        <TabBar :active-id="activeSetupOptionLocalisedConfig.id" :aria-label="t(TEXT, 'sections.aria')" :items="setupTabItems" @select="handleSelectTab">
            <template #default="{ item }">
                <HomeIcon v-if="item.id === 'home'" class="size-5!" :stroke-width="1.5" />
                <div v-else class="text-sm">{{ item.label }}</div>
            </template>
        </TabBar>

        <!-- Body ─ Active setup tab's panel. -->
        <RouterView v-slot="{ Component }">
            <ComponentLoadingSpinner v-if="setupOptionPanelIsLoading" />

            <!-- Keyed by route: the module tabs share one 'PluginList' instance, whose selection state won't clear on its own when reused. -->
            <component
                :is="Component"
                v-else
                :key="routeName"
                v-bind="routeName === 'setup' ? { setupOptionLocalisedConfigs } : { setupOptionLocalisedConfig: activeSetupOptionLocalisedConfig }"
            />
        </RouterView>
    </StudioLayout>
</template>
