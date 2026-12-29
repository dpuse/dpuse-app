<script setup lang="ts">
// ── Local Framework
import type { OtherServiceId } from '../_otherServices';
import { t } from '@/state/locale';
import { TEXT } from './ServiceDetail_.json';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type DescribedServiceId = Exclude<OtherServiceId, 'axiom'>; // Axiom's page says what Axiom is used for in the introduction to its list of events.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { serviceId } = defineProps<{ serviceId: DescribedServiceId }>();

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PURPOSE_KEYS: Record<DescribedServiceId, keyof typeof TEXT> = {
    cloudflare: 'cloudflare.purpose.text',
    hanko: 'hanko.purpose.text'
};
const RECEIVED_KEYS: Record<DescribedServiceId, keyof typeof TEXT> = {
    cloudflare: 'cloudflare.received.text',
    hanko: 'hanko.received.text'
};
</script>

<template>
    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm" data-region="ServiceDetail">
        <dt class="text-muted">{{ t(TEXT, 'purpose.label') }}</dt>
        <dd>{{ t(TEXT, PURPOSE_KEYS[serviceId]) }}</dd>
        <dt class="text-muted">{{ t(TEXT, 'received.label') }}</dt>
        <dd>{{ t(TEXT, RECEIVED_KEYS[serviceId]) }}</dd>
    </dl>
</template>
