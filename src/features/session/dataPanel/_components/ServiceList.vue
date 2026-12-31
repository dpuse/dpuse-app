<script setup lang="ts">
// The third-party services DPUse uses, each with what it is used for and what it receives.

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './ServiceList_.json';
import { OTHER_SERVICE_CONFIGS, type OtherServiceId } from '../_otherServices';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PURPOSE_KEYS: Record<OtherServiceId, keyof typeof TEXT> = {
    axiom: 'axiom.purpose.text',
    betterStack: 'betterStack.purpose.text',
    cloudflare: 'cloudflare.purpose.text',
    hanko: 'hanko.purpose.text'
};
const RECEIVED_KEYS: Record<OtherServiceId, keyof typeof TEXT> = {
    axiom: 'axiom.received.text',
    betterStack: 'betterStack.received.text',
    cloudflare: 'cloudflare.received.text',
    hanko: 'hanko.received.text'
};
</script>

<template>
    <ul class="flex flex-col gap-y-4 text-sm" data-region="ServiceList">
        <li v-for="serviceConfig in OTHER_SERVICE_CONFIGS" :key="serviceConfig.id" class="flex flex-col gap-y-1" :data-service="serviceConfig.id">
            <h4 class="heading-block">{{ serviceConfig.label }}</h4>
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
                <dt class="text-muted">{{ t(TEXT, 'purpose.label') }}</dt>
                <dd>{{ t(TEXT, PURPOSE_KEYS[serviceConfig.id]) }}</dd>
                <dt class="text-muted">{{ t(TEXT, 'received.label') }}</dt>
                <dd>{{ t(TEXT, RECEIVED_KEYS[serviceConfig.id]) }}</dd>
            </dl>
        </li>
    </ul>
</template>
