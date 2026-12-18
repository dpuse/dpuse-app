<script setup lang="ts">
// ── Local Framework
import type { OtherServiceId } from '../_otherServices';
import { t } from '@/state/locale';
import { TEXT } from './ServiceDetail_.json';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { heldItems, serviceId } = defineProps<{
    heldItems: { id: string; isDisabled: boolean; label: string }[]; // The items of the list whose data the service keeps. A disabled one is named but opens nothing.
    serviceId: OtherServiceId;
}>();
defineEmits<{ select: [itemId: string] }>();

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PURPOSE_KEYS: Record<OtherServiceId, keyof typeof TEXT> = {
    axiom: 'axiom.purpose.text',
    cloudflare: 'cloudflare.purpose.text',
    hanko: 'hanko.purpose.text'
};
const RECEIVED_KEYS: Record<OtherServiceId, keyof typeof TEXT> = {
    axiom: 'axiom.received.text',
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
        <dt class="text-muted">{{ t(TEXT, 'keeps.label') }}</dt>
        <dd class="flex flex-col items-start gap-y-1">
            <template v-for="item in heldItems" :key="item.id">
                <span v-if="item.isDisabled" class="opacity-50">{{ item.label }}</span>
                <button
                    v-else
                    class="text-left text-accent hover:text-accent-hover hover:underline hover:decoration-accent-hover/40 hover:underline-offset-2"
                    type="button"
                    @click="$emit('select', item.id)"
                >
                    {{ item.label }}
                </button>
            </template>
        </dd>
    </dl>
</template>
