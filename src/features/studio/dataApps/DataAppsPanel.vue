<script setup lang="ts">
// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './DataAppsPanel_.json';

// ── Static Components
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import Separator from '@/components/ui/Separator.vue';
import StudioHeader from '@/features/studio/_components/StudioHeader.vue';
import StudioLayout from '@/features/studio/_components/StudioLayout.vue';

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// TODO: Temporary, for checking that errors reach Better Stack and are grouped there. Remove it, its button and its text
// once they do.
//
// Thrown rather than reported directly, so it takes the same path as an error nothing else handled.
function handleGenerateTestError(): never {
    throw new AppError('Test error.', 'dpuse-app.DataAppsPanel.handleGenerateTestError');
}
</script>

<template>
    <StudioLayout>
        <StudioHeader class="flex-none" :title="t(TEXT, 'buildDataApps.title')" />

        <Separator />

        <ScrollArea class="flex-1" scroll-area-padding-bottom="var(--vertical-scroll-bottom-screen-inset)" scroll-area-padding-left="16px" scroll-area-padding-top="16px">
            <RectangleButton variant="outline" @click="handleGenerateTestError">{{ t(TEXT, 'testError.label') }}</RectangleButton>
        </ScrollArea>
    </StudioLayout>
</template>
