<script setup lang="ts">
// ── External Dependencies & Registrations
import type { Component } from 'vue';
import { ArrowDownIcon, ArrowLeftToLineIcon, CornerDownLeftIcon } from '@lucide/vue';

// ── DPUse Framework
import type { RecordDelimiterId } from '@dpuse/dpuse-shared';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Each delimiter is drawn as what its characters do on a typewriter, as the tab's arrow is for a value delimiter. A
// newline (LF) moves down a line, a carriage return (CR) goes back to the start of the line, and both together are the
// return key's arrow, down and back.
const RECORD_DELIMITER_ICONS: Record<RecordDelimiterId, Component> = {
    '\n': ArrowDownIcon,
    '\r': ArrowLeftToLineIcon,
    '\r\n': CornerDownLeftIcon
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { recordDelimiterId } = defineProps<{ recordDelimiterId: RecordDelimiterId }>();
</script>

<template>
    <!-- Record Delimiter ─ A fixed 18px, as a value delimiter's mark is, so the two line up in a list of settings. -->
    <span aria-hidden="true" class="flex size-4.5 flex-none items-center justify-center text-muted" data-region="RecordDelimiterIcon">
        <component :is="RECORD_DELIMITER_ICONS[recordDelimiterId]" class="size-full" :stroke-width="1.5" />
    </span>
</template>
