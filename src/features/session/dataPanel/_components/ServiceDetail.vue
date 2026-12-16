<script setup lang="ts">
// ── Local Framework
import type { OtherServiceId } from '../_otherServices';
import { t } from '@/state/locale';
import { TEXT } from './ServiceDetail_.json';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { serviceId } = defineProps<{ serviceId: OtherServiceId }>();

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PURPOSE_KEYS: Record<OtherServiceId, keyof typeof TEXT> = {
    anthropic: 'anthropic.purpose.text',
    axiom: 'axiom.purpose.text',
    cloudflare: 'cloudflare.purpose.text',
    hanko: 'hanko.purpose.text',
    openAI: 'openAI.purpose.text'
};
const RECEIVED_KEYS: Record<OtherServiceId, keyof typeof TEXT> = {
    anthropic: 'assistant.received.text',
    axiom: 'axiom.received.text',
    cloudflare: 'cloudflare.received.text',
    hanko: 'hanko.received.text',
    openAI: 'assistant.received.text'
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
