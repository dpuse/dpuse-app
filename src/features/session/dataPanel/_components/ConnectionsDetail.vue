<script setup lang="ts">
// Everything DPUse keeps for each service connected to the account. The provider's access tokens stay on DPUse's
// servers and never reach the browser, so each connection says they are kept without showing them.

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
// nothing of the user's. A connection whose connector the app no longer has keeps its place, named by its connector's id.
const accountConnections = computed(() =>
    connectionAccountConfigs.value.map((accountConfig) => ({
        externalAccountId: accountConfig.externalAccountId ?? t(TEXT, 'unknown.text'),
        id: accountConfig.id,
        label: connectionLocalisedConfigs.value.find((config) => config.id === accountConfig.id)?.label ?? accountConfig.connectorId
    }))
);
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ConnectionsDetail">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>
        <BusyBar v-if="accountConnectionsStatusTypeId === 'pending'" />
        <p v-else-if="accountConnections.length === 0" class="text-sm">{{ t(TEXT, 'none.text') }}</p>
        <ul v-else class="flex flex-col gap-y-5 text-sm">
            <li v-for="connection in accountConnections" :key="connection.id" class="flex flex-col gap-y-2 not-first:border-t not-first:border-separator not-first:pt-4">
                <h3 class="heading-block">{{ connection.label }}</h3>
                <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
                    <dt class="text-muted">{{ t(TEXT, 'connectionId.label') }}</dt>
                    <dd class="break-all">{{ connection.id }}</dd>
                    <dt class="text-muted">{{ t(TEXT, 'externalAccountId.label') }}</dt>
                    <dd class="break-all">{{ connection.externalAccountId }}</dd>
                    <dt class="text-muted">{{ t(TEXT, 'tokens.label') }}</dt>
                    <dd>{{ t(TEXT, 'tokens.text') }}</dd>
                </dl>
            </li>
        </ul>
    </div>
</template>
