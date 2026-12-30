<script setup lang="ts">
// ── Local Framework
import { localeId } from '@/state/locale';

// ── Static Components
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
</script>

<template>
    <div class="flex h-full items-center justify-center overflow-y-auto overscroll-y-none">
        <RectangleButton @click="localeId = 'en'">English (UK)</RectangleButton>
        <RectangleButton @click="localeId = 'es'">Español (España)</RectangleButton>
    </div>
</template>
