<script setup lang="ts">
// What the chat pane shows before its first message: a short invitation to ask the assistant something. The pane's
// header already names the assistant, and the studio's home screen presents the workflow, so neither is repeated here.

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './ChatEmptyState_.json';
</script>

<template>
    <div class="mx-auto flex max-w-prose flex-col pt-4 pb-8" data-region="ChatEmptyState">
        <h2 class="text-lg font-semibold tracking-tight text-pretty text-emphasis @md:text-xl">{{ t(TEXT, 'intro.title') }}</h2>
        <p class="mt-1 text-sm text-pretty text-muted">{{ t(TEXT, 'intro.text') }}</p>
    </div>
</template>
