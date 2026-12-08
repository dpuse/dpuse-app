<script setup lang="ts">
// ── External Dependencies & Registrations
import { useRoute } from 'vue-router';
import { computed, useId } from 'vue';

// ── DPUse Framework
import type { LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './SetupHome_.json';
import type { SetupOptionConfig, SetupOptionGroupId } from '@/features/studio/setup/useSetupOptions';

// ── Static Components
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The page's sections, in order. Each lists the options whose 'groupId' matches.
const SETUP_GROUPS: { id: SetupOptionGroupId; textKey: keyof typeof TEXT; titleKey: keyof typeof TEXT }[] = [
    { id: 'context', textKey: 'context.text', titleKey: 'context.title' },
    { id: 'capabilities', textKey: 'capabilities.text', titleKey: 'capabilities.title' }
];

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { setupOptionLocalisedConfigs } = defineProps<{ setupOptionLocalisedConfigs: LocalisedConfig<SetupOptionConfig>[] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const route = useRoute();
const headingIdPrefix = useId(); // Keeps each heading's id unique on the page, for 'aria-labelledby'.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const setupGroups = computed(() => SETUP_GROUPS.map((group) => ({ ...group, configs: setupOptionLocalisedConfigs.filter((config) => config.groupId === group.id) })));
</script>

<template>
    <ScrollArea class="flex-1" scroll-area-padding-bottom="var(--vertical-scroll-bottom-screen-inset)">
        <div class="@container max-w-4xl pl-page">
            <section v-for="group in setupGroups" :key="group.id" :aria-labelledby="`${headingIdPrefix}-${group.id}`" class="mt-6 first:mt-4">
                <h2 :id="`${headingIdPrefix}-${group.id}`" class="mb-4 border-b border-separator pb-1.5">{{ t(TEXT, group.titleKey) }}</h2>
                <div class="grid grid-cols-1 gap-4 @min-[33rem]:grid-cols-2 @min-[50rem]:grid-cols-3">
                    <!-- A section with a single card puts its text beside the card on wide screens, rather than above it. -->
                    <p class="col-span-full self-start text-sm text-muted" :class="{ '@min-[50rem]:col-span-2': group.configs.length === 1 }">
                        {{ t(TEXT, group.textKey) }}
                    </p>
                    <ConfigCard v-for="config in group.configs" :key="config.id" :config="config" :to="{ name: config.to, query: route.query }" />
                </div>
            </section>
        </div>
    </ScrollArea>
</template>
