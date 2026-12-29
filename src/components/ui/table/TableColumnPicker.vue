<script setup lang="ts" generic="T extends RowData">
// ── External Dependencies & Registrations
import { Columns3CogIcon } from '@lucide/vue';
import { useEventListener } from '@vueuse/core';
import { type CSSProperties, ref, useId, useTemplateRef } from 'vue';
import type { RowData, Table } from '@tanstack/vue-table';

import { t } from '@/state/locale';
import { TEXT } from './TableColumnPicker_.json';

// ── Static Components
import Checkbox from '@/components/ui/action/Checkbox.vue';
import type { TableFeatureSet } from './tableFeatures';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LIST_GAP_PX = 4; // Between the button and the list below it.
const VIEWPORT_MARGIN_PX = 16; // Keeps the list clear of the window's edges.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isDisabled, isLabelHidden, table } = defineProps<{
    isDisabled?: boolean; // Dimmed while the rows are not on screen, because the choice would change nothing the user can see.
    isLabelHidden?: boolean; // Shows the icon alone, in a toolbar short of room. The label is still read out.
    table: Table<TableFeatureSet, T>;
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const listId = useId();
const triggerId = useId();
const listIsOpen = ref(false);
const listPosition = ref<CSSProperties>({});
const triggerElement = useTemplateRef<HTMLButtonElement>('trigger');
const listElement = useTemplateRef<HTMLDivElement>('list');

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// The open list is placed once and does not follow the page, so it closes rather than drift from its button, as a menu
// does.
useEventListener(globalThis, 'resize', () => {
    if (listElement.value?.matches(':popover-open') === true) listElement.value.hidePopover();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// The list opens below its button, lined up with the button's end, because the button sits towards the right of the
// toolbar. Placed before it shows, so it never appears in the wrong place first.
function handlePlaceList(event: ToggleEvent): void {
    listIsOpen.value = event.newState === 'open';
    const triggerBounds = triggerElement.value?.getBoundingClientRect();
    if (triggerBounds == null || event.newState !== 'open') return;
    const top = triggerBounds.bottom + LIST_GAP_PX;
    listPosition.value = {
        maxHeight: `${String(innerHeight - top - VIEWPORT_MARGIN_PX)}px`,
        maxWidth: `${String(document.documentElement.clientWidth - 2 * VIEWPORT_MARGIN_PX)}px`,
        right: `${String(Math.max(VIEWPORT_MARGIN_PX, document.documentElement.clientWidth - triggerBounds.right))}px`,
        top: `${String(top)}px`
    };
}
</script>

<template>
    <div class="flex self-stretch" data-region="TableColumnPicker">
        <button
            :id="triggerId"
            ref="trigger"
            :aria-expanded="listIsOpen"
            class="relative flex items-center gap-x-1 px-2.5 text-sm text-muted not-disabled:hover:state-hover focus-visible:-outline-offset-2 disabled:opacity-50"
            :disabled="isDisabled"
            :popovertarget="listId"
            :title="isLabelHidden ? t(TEXT, 'columns.label') : undefined"
            type="button"
        >
            <Columns3CogIcon aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
            <span :class="{ 'sr-only': isLabelHidden }">{{ t(TEXT, 'columns.label') }}</span>
        </button>

        <!-- Column List ─ In the top layer, so the toolbar, which clips what does not fit, cannot cut it off. The browser
             closes it on Escape or a click outside. Styled as a menu, but with checkboxes in place of ticks, because
             several columns can be shown or hidden while it stays open, where a menu closes on each choice. -->
        <div
            :id="listId"
            ref="list"
            :aria-labelledby="triggerId"
            class="menu-panel inset-auto m-0 min-w-48 overflow-y-auto overscroll-y-none"
            popover="auto"
            role="group"
            :style="listPosition"
            @beforetoggle="handlePlaceList"
        >
            <label v-for="col in table.getAllColumns().filter((c) => c.getCanHide())" :key="col.id" class="menu-item">
                <Checkbox :model-value="col.getIsVisible()" @update:model-value="col.toggleVisibility($event)" />
                <span class="min-w-0 flex-1">{{ String(col.columnDef.header) }}</span>
            </label>
        </div>
    </div>
</template>
