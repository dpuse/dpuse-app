<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── Local Framework
import { accountConnectionsStatusTypeId } from '@/state/session';
import { t } from '@/state/locale';
import { TEXT } from './ConnectionsDetail_.json';
import { connectionAccountConfigs, connectionLocalisedConfigs } from '@/state/configs';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Only the account's own connections. A connector that needs no sign-in has a connection for everyone, which holds
// nothing of the user's.
const accountConnectionLocalisedConfigs = computed(() => {
    const accountConnectionIds = new Set(connectionAccountConfigs.value.map((config) => config.id));
    return connectionLocalisedConfigs.value.filter((config) => accountConnectionIds.has(config.id));
});
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ConnectionsDetail">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>
        <BusyBar v-if="accountConnectionsStatusTypeId === 'pending'" />
        <p v-else-if="accountConnectionLocalisedConfigs.length === 0" class="text-sm">{{ t(TEXT, 'none.text') }}</p>
        <ul v-else class="flex flex-col gap-y-1 text-sm">
            <li v-for="config in accountConnectionLocalisedConfigs" :key="config.id" class="rounded-md bg-zinc-50 px-2 py-1 dark:bg-zinc-300/10">{{ config.label }}</li>
        </ul>
    </div>
</template>
