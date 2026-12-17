<script setup lang="ts">
// The header over a section's details in the manage dialog. It names the item shown, and on a narrow dialog adds the way
// back to the sidebar.

// ── External Dependencies & Registrations
import { ArrowBigLeftIcon } from '@lucide/vue';
import { inject } from 'vue';

// ── Local Framework
import { manageContextKey } from './manageSection';
import { t } from '@/state/locale';
import { TEXT } from './ManageHeader_.json';

// ── Static Components
import IconButton from '@/components/ui/action/IconButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { title } = defineProps<{ title: string }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const manageContext = inject(manageContextKey, null); // Absent in a unit test of a section by itself.
</script>

<template>
    <!-- The right padding keeps the title clear of the dialog's close button, and the height lines it up with it. -->
    <div class="flex h-15 flex-none items-center gap-x-1 border-b border-separator pr-14 pl-page" data-region="ManageHeader">
        <IconButton v-if="manageContext?.isNarrow.value" :accessible-label="t(TEXT, 'back.aria')" class="-ml-2" size="sm" @click="manageContext.closeDetail">
            <ArrowBigLeftIcon stroke-width="1.25" />
        </IconButton>
        <h2 class="min-w-0 truncate text-lg font-medium">{{ title }}</h2>
    </div>
</template>
