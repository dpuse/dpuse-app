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
    note?: string; // Pale text at the right end of the row, such as a size.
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
    <!-- The label lines up under the section's name, clear of its icon. -->
    <button
        :aria-current="isCurrent ? 'true' : undefined"
        class="mx-2 flex items-baseline gap-x-3 rounded py-1 pr-2 pl-9 text-left text-[15px] leading-6 focus-visible:-outline-offset-2 disabled:opacity-50"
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
        <span v-if="note" class="flex-none text-xs text-muted tabular-nums">{{ note }}</span>
    </button>
</template>
