<script setup lang="ts">
// An item in the manage dialog's sidebar. Selecting one shows its details, which on a narrow dialog replace the sidebar,
// even when it is the item the user has just come back from.

// ── External Dependencies & Registrations
import { inject } from 'vue';

// ── Local Framework
import { manageContextKey } from './manageSection';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isCurrent, isDestructive, isDisabled, label, note } = defineProps<{
    isCurrent: boolean;
    isDestructive?: boolean;
    isDisabled?: boolean;
    label: string;
    note?: string; // Small text at the right end of the row, such as a size. Pale, and darker on a hovered or current row, as an option's tag is.
}>();
const emit = defineEmits<{ select: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const manageContext = inject(manageContextKey, null); // Absent in a unit test of a section by itself.

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelect(): void {
    emit('select');
    manageContext?.openDetail();
}
</script>

<template>
    <!-- The label lines up under the section's name, clear of its icon, and the fill starts 8px before it, so the item
         reads as part of the section. -->
    <button
        :aria-current="isCurrent ? 'true' : undefined"
        class="group mr-2 ml-9 flex items-baseline gap-x-3 rounded-md px-2 py-1 text-left text-sm/6 focus-visible:-outline-offset-2 disabled:opacity-50"
        :class="[
            isCurrent ? 'state-selected hover:state-selected-hover' : 'not-disabled:hover:state-hover-row',
            isDestructive ? 'text-danger-text' : isCurrent ? 'text-emphasis' : ''
        ]"
        data-region="ManageListItem"
        :disabled="isDisabled"
        type="button"
        @click="handleSelect"
    >
        <span class="min-w-0 flex-1 truncate">{{ label }}</span>
        <span v-if="note" class="flex-none text-xs tabular-nums" :class="isCurrent ? 'text-muted' : 'text-subtle group-not-disabled:group-hover:text-muted'">{{ note }}</span>
    </button>
</template>
