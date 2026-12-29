<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';
import { useLocalStorage } from '@vueuse/core';

// ── Local Framework
import { defineLazyComponent } from '@/utilities/index.ts';
import { loadChatPanel } from './assistantLoaders';
import { t } from '@/state/locale';
import { TEXT } from './AssistantLayout_.json';
import { ASSISTANT_MODEL_CONFIGS, type AssistantModelConfig } from './chat/modelConfigs';

// ── Static Components
import AssistantHeader from './_components/AssistantHeader.vue';
import AssistantReturnLink from './_components/AssistantReturnLink.vue';
import Separator from '@/components/ui/Separator.vue';

// ── Dynamic Components
const ChatPanel = defineLazyComponent(loadChatPanel, 'ChatPanel');

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const MODEL_ID_KEY = 'dpuse-assistantModelId';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { studioPaneIsHidden } = defineProps<{ studioPaneIsHidden: boolean }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const modelId = useLocalStorage(MODEL_ID_KEY, ASSISTANT_MODEL_CONFIGS[0].id); // An id no longer offered falls back in 'selectedModelConfig'.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const selectedModelConfig = computed<AssistantModelConfig>(() => ASSISTANT_MODEL_CONFIGS.find((config) => config.id === modelId.value) ?? ASSISTANT_MODEL_CONFIGS[0]);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleModelChange(newModelConfig: AssistantModelConfig): void {
    modelId.value = newModelConfig.id;
}
</script>

<template>
    <!-- '@container' is what the chat's input measures itself against, because this pane's width changes whenever a
         splitter moves, and no media query reports that. -->
    <div class="@container relative flex h-full min-w-0 flex-col" data-region="AssistantLayout">
        <AssistantHeader class="mx-page flex-none" :title="t(TEXT, 'assistant.title')" />

        <Separator />

        <AssistantReturnLink />

        <div class="relative flex min-h-0 flex-1" data-region="AssistantChatPane">
            <ChatPanel :model-config="selectedModelConfig" :model-configs="ASSISTANT_MODEL_CONFIGS" :studio-pane-is-hidden="studioPaneIsHidden" @model-change="handleModelChange" />
        </div>
    </div>
</template>
