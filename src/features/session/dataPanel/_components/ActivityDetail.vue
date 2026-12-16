<script setup lang="ts">
// The user's activity as two tabs: every event recorded, and the average of each web vital measured.

// ── External Dependencies & Registrations
import { type Component, computed, ref, useId } from 'vue';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { t } from '@/state/locale';
import { TEXT } from './ActivityDetail_.json';
import { TAB_CLASSES, TAB_SELECTED_CLASSES, TAB_UNSELECTED_CLASSES } from '@/components/ui/action/action';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ActivityEventList from './ActivityEventList.vue';
import WebVitalSummary from './WebVitalSummary.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface ActivityTab {
    component: Component;
    id: 'events' | 'webVitals';
    labelKey: keyof typeof TEXT;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const ACTIVITY_TABS: ActivityTab[] = [
    { component: ActivityEventList, id: 'events', labelKey: 'events.label' },
    { component: WebVitalSummary, id: 'webVitals', labelKey: 'webVitals.label' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const elementIdPrefix = useId(); // Tabs and their panel reference each other by id, which must be unique on the page.
const selectedTabId = ref<ActivityTab['id']>('events');
const selectedTab = computed(() =>
    assertDefined(
        ACTIVITY_TABS.find((tab) => tab.id === selectedTabId.value),
        `Expected an activity tab with id '${selectedTabId.value}'.`
    )
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Arrow keys, Home and End move between tabs and select as they go, since only the selected tab is in the tab order.
function handleNavigateTabs(event: KeyboardEvent, tabIndex: number): void {
    const lastIndex = ACTIVITY_TABS.length - 1;
    const nextIndexByKey: Partial<Record<string, number>> = {
        ArrowLeft: tabIndex === 0 ? lastIndex : tabIndex - 1,
        ArrowRight: tabIndex === lastIndex ? 0 : tabIndex + 1,
        End: lastIndex,
        Home: 0
    };
    const nextIndex = nextIndexByKey[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    selectedTabId.value = assertDefined(ACTIVITY_TABS[nextIndex]).id;
    const tabElements = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
    tabElements?.[nextIndex]?.focus();
}
</script>

<template>
    <div class="flex flex-col gap-y-4" data-region="ActivityDetail">
        <!-- Tabs -->
        <div :aria-label="t(TEXT, 'tabs.aria')" class="-ml-1.5 flex flex-none items-center gap-x-px border-b border-separator" role="tablist">
            <ActionWrapper
                v-for="(tab, tabIndex) in ACTIVITY_TABS"
                :id="`${elementIdPrefix}-${tab.id}-tab`"
                :key="tab.id"
                :aria-controls="`${elementIdPrefix}-panel`"
                :aria-selected="tab.id === selectedTabId"
                class="py-1.75"
                :class="[TAB_CLASSES, tab.id === selectedTabId ? TAB_SELECTED_CLASSES : TAB_UNSELECTED_CLASSES]"
                role="tab"
                :tabindex="tab.id === selectedTabId ? 0 : -1"
                @click="selectedTabId = tab.id"
                @keydown="handleNavigateTabs($event, tabIndex)"
            >
                <div class="text-sm">{{ t(TEXT, tab.labelKey) }}</div>
            </ActionWrapper>
        </div>

        <!-- Tab Panel ─ 'KeepAlive' keeps each tab's results, so moving between tabs reads nothing again. -->
        <div :id="`${elementIdPrefix}-panel`" :aria-labelledby="`${elementIdPrefix}-${selectedTabId}-tab`" role="tabpanel" tabindex="0">
            <KeepAlive>
                <component :is="selectedTab.component" />
            </KeepAlive>
        </div>
    </div>
</template>
