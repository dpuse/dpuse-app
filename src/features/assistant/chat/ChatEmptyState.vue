<script setup lang="ts">
// What the chat pane shows before its first message. This is where the assistant's former 'about' view ended up: the
// workflow it described is most useful at the point the user has not yet asked anything, and it was a whole view of its
// own for content the studio's home screen already presents at full size.
//
// Sized for a pane rather than a page. The original was laid out for the width of a browser window — 'py-24', a
// 7xl measure, a 5xl heading — and this pane can be a fifth of one.

// ── External Dependencies & Registrations
import { useRoute } from 'vue-router';

// ── Local Framework
import { useStudioOptions } from '@/features/studio/options/useStudioOptions';

import { t } from '@/state/locale';
import { TEXT } from './ChatEmptyState_.json';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const route = useRoute();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const workflowOptionConfigs = useStudioOptions();
</script>

<template>
    <div class="mx-auto flex max-w-prose flex-col justify-center pt-4 pb-8" data-region="ChatEmptyState">
        <h2 class="text-sm font-semibold text-accent">{{ t(TEXT, 'intro.title') }}</h2>
        <p class="mt-1 text-lg font-semibold tracking-tight text-pretty text-emphasis @md:text-xl">{{ t(TEXT, 'intro.text') }}</p>

        <!-- One column until the pane is genuinely wide enough for two. A container query, not a viewport one: this sits
             inside a pane nested in another pane, so neither splitter's position is visible to a media query. -->
        <ul class="mt-6 grid grid-cols-1 gap-3 @md:grid-cols-2">
            <li v-for="config in workflowOptionConfigs" :key="config.id" class="flex">
                <ActionWrapper class="flex flex-1 flex-col items-start rounded-md border border-separator p-3 text-left" :to="{ name: config.id, query: route.query }">
                    <!-- The icon is centred on the label's first line, so it stays beside the first words when a long
                         label wraps. -->
                    <span class="flex items-start gap-x-2 text-sm font-semibold text-emphasis">
                        <ConfigIcon class="mt-[calc((1lh-1.5rem)/2)] size-6" :icon="config.icon" :icon-dark="config.iconDark" />
                        {{ config.label }}
                    </span>
                    <p class="mt-1 text-sm text-muted">{{ config.description }}</p>
                </ActionWrapper>
            </li>
        </ul>
    </div>
</template>
