<script setup lang="ts">
// Chooses the light or dark appearance, or the device's own. The session menu and the Workspace dialog both show it.

// ── External Dependencies & Registrations
import type { Component } from 'vue';
import { MonitorIcon, MoonIcon, SunIcon } from '@lucide/vue';

// ── Local Framework
import { appearance } from '@/state/appearance';
import { t } from '@/state/locale';
import { TEXT } from './AppearanceChooser_.json';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The appearance choices, in the order the chooser shows them.
const APPEARANCE_OPTIONS: { icon: Component; id: 'auto' | 'dark' | 'light'; textKey: keyof typeof TEXT }[] = [
    { icon: MonitorIcon, id: 'auto', textKey: 'system.label' },
    { icon: SunIcon, id: 'light', textKey: 'light.label' },
    { icon: MoonIcon, id: 'dark', textKey: 'dark.label' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { store: currentAppearance } = appearance;

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSetAppearance(mode: 'dark' | 'light' | 'auto'): void {
    appearance.value = mode;
}
</script>

<template>
    <!-- One bordered group with a line between its segments, as the website's appearance switch is, so the three read as
         one choice. The chosen segment takes the floating pill's colours, as the selected view in a toolbar does. Each is
         a toggle button, not a radio button, so arrow keys do not change the whole app's look on the way to a choice. -->
    <div :aria-label="t(TEXT, 'appearance.aria')" class="flex overflow-hidden rounded-md border border-separator" data-region="AppearanceChooser" role="group">
        <ActionWrapper
            v-for="option in APPEARANCE_OPTIONS"
            :key="option.id"
            :aria-pressed="currentAppearance === option.id"
            class="flex flex-1 flex-col items-center justify-center p-1.75 not-first:border-l not-first:border-separator focus-visible:-outline-offset-2"
            :class="currentAppearance === option.id ? 'bg-pill text-selected-text hover:bg-pill-hover' : 'hover:state-hover active:state-press dark:text-content'"
            @click="handleSetAppearance(option.id)"
        >
            <component :is="option.icon" aria-hidden="true" class="size-4.5" :stroke-width="1.6" />
            <span class="mt-0.5 max-w-full truncate text-xs">{{ t(TEXT, option.textKey) }}</span>
        </ActionWrapper>
    </div>
</template>
