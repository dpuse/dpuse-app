<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed, useId } from 'vue';

// ── DPUse Framework
import type { LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './PluginsHome_.json';
import { usePluginsRoute } from '@/features/session/pluginsPanel/usePluginsRoute';
import type { PluginTabConfig, PluginTabGroupId } from '@/features/session/pluginsPanel/usePluginTabs';

// ── Static Components
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The page's sections, in order. Each lists the options whose 'groupId' matches.
const PLUGIN_TAB_GROUPS: { id: PluginTabGroupId; textKey: keyof typeof TEXT; titleKey: keyof typeof TEXT }[] = [
    { id: 'context', textKey: 'context.text', titleKey: 'context.title' },
    { id: 'capabilities', textKey: 'capabilities.text', titleKey: 'capabilities.title' }
];

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { pluginTabLocalisedConfigs } = defineProps<{ pluginTabLocalisedConfigs: LocalisedConfig<PluginTabConfig>[] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { openTab } = usePluginsRoute();
const headingIdPrefix = useId(); // Keeps each heading's id unique on the page, for 'aria-labelledby'.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const pluginTabGroups = computed(() => PLUGIN_TAB_GROUPS.map((group) => ({ ...group, configs: pluginTabLocalisedConfigs.filter((config) => config.groupId === group.id) })));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleOpenTab(pluginTabLocalisedConfig: LocalisedConfig<PluginTabConfig>): void {
    if (pluginTabLocalisedConfig.to != null) openTab(pluginTabLocalisedConfig.to);
}
</script>

<template>
    <ScrollArea class="flex-1" scroll-area-padding-bottom="var(--vertical-scroll-bottom-screen-inset)">
        <div class="@container max-w-4xl pl-page">
            <section
                v-for="group in pluginTabGroups"
                :key="group.id"
                :aria-labelledby="`${headingIdPrefix}-${group.id}`"
                class="mt-5 border-t border-separator pt-4 first:mt-4 first:border-t-0 first:pt-0"
            >
                <h2 :id="`${headingIdPrefix}-${group.id}`" class="mb-2 heading-section">{{ t(TEXT, group.titleKey) }}</h2>
                <div class="grid grid-cols-1 gap-4 @min-[33rem]:grid-cols-2 @min-[50rem]:grid-cols-3">
                    <!-- A section with a single card puts its text beside the card on wide screens, rather than above it. -->
                    <p class="col-span-full self-start text-sm text-muted" :class="{ '@min-[50rem]:col-span-2': group.configs.length === 1 }">
                        {{ t(TEXT, group.textKey) }}
                    </p>
                    <ConfigCard v-for="config in group.configs" :key="config.id" :config="config" @click="handleOpenTab(config)" />
                </div>
            </section>
        </div>
    </ScrollArea>
</template>
