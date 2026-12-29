<script setup lang="ts">
// ── External Dependencies & Registrations
import { useElementSize } from '@vueuse/core';
import { ArrowLeftFromLineIcon, ArrowLeftIcon, ArrowRightToLineIcon } from '@lucide/vue';
import { computed, inject, ref, useTemplateRef } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './StudioDocumentPanel_.json';
import { gridDetailIsSheetKey, gridDetailIsSplitKey, gridDetailIsWide, gridDetailWidthKey } from '@/components/ui/grid/gridDetail';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { icon, iconDark, isBackHidden, overline, title } = defineProps<{
    icon?: string | null;
    iconDark?: string | null;
    isBackHidden?: boolean; // The screen has its own way back, such as a trail, so the header is text and never a link.
    overline?: string;
    title: string;
}>();

defineSlots<{
    actions?(): unknown; // Rendered at the right of the title row.
    default?(): unknown; // Rendered below the header and tags.
    tags?(): unknown; // Rendered as a wrapping row below the header.
}>();

defineEmits<{ close: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const actionsElement = useTemplateRef<HTMLElement>('actionsElement');
const panesAreSplit = inject(gridDetailIsSplitKey, ref(false));
const detailIsSheet = inject(gridDetailIsSheetKey, ref(false));
const detailWidth = inject(gridDetailWidthKey, null); // Absent where no panel is above. A default, so Vue does not warn that nothing provides it.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const headerLeadsBack = computed(() => !panesAreSplit.value && !isBackHidden); // Side by side, the list is in view and there is nothing to go back to.
const iconIsPresent = computed(() => [icon, iconDark].some((svg) => svg != null && svg !== ''));
const { width: actionsWidth } = useElementSize(actionsElement);
const widthButtonIsShown = computed(() => detailWidth?.isOffered.value === true);
const headerMarginRight = computed(() => `${String(Math.max(36, actionsWidth.value + 8))}px`); // Keeps the title clear of however many actions there are.

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleToggleWidth(): void {
    gridDetailIsWide.value = !gridDetailIsWide.value;
}
</script>

<template>
    <!-- In a sheet the header starts lower, so the actions on the title row sit clear below the sheet's close button
         rather than against it. The document's own lists are rows of facts, not prose, so they take no dots or indent.
         A list in rendered markdown ('data-markdown') keeps them, as in every other document. -->
    <div
        class="dpuse-prose relative [&_ul:not([data-markdown]_ul)]:list-none [&_ul:not([data-markdown]_ul)]:pl-0"
        :class="detailIsSheet ? 'pt-9' : 'pt-4'"
        data-region="StudioDocumentPanel"
    >
        <!-- Header -->
        <div class="relative">
            <ActionWrapper class="group block w-full min-w-0 cursor-pointer text-left" :class="{ 'pointer-events-none': !headerLeadsBack }" @click="$emit('close')">
                <!-- Overline with optional back icon. -->
                <div
                    v-if="overline"
                    class="flex min-w-0 items-center gap-x-0.5 text-sm leading-tight"
                    :class="
                        !headerLeadsBack
                            ? 'text-muted'
                            : 'text-accent group-hover:text-accent-hover group-hover:underline group-hover:decoration-accent-hover/40 group-hover:underline-offset-2'
                    "
                    :style="{ marginRight: headerMarginRight }"
                >
                    <ArrowLeftIcon v-if="headerLeadsBack" class="size-4 flex-none" :stroke-width="1.75" />
                    <span class="min-w-0 truncate">{{ overline }} </span>
                </div>

                <!-- Icon/Title -->
                <div class="flex min-w-0 items-start gap-x-2" :style="{ marginRight: headerMarginRight }">
                    <!-- One title line tall, so the icon centres on the first line however the title wraps. -->
                    <div v-if="iconIsPresent" class="flex h-10 flex-none items-center">
                        <ConfigIcon class="h-7" :icon="icon" :icon-dark="iconDark" />
                    </div>
                    <!-- Without an icon, the title moves up by the space above the icon, so it sits as close to the overline
                         as the icon would. Only the top changes, so the actions stay level with the title. -->
                    <h1 class="min-w-0 pb-1 text-left leading-8 wrap-break-word whitespace-normal" :class="iconIsPresent ? 'pt-1' : '-mt-0.5'">
                        {{ title }}
                    </h1>
                </div>
            </ActionWrapper>

            <!-- Actions ─ Beside the header button rather than inside it, because a button may not contain buttons. They sit in
                 the right margin the header keeps clear, and are centred on the title row whatever the overline's height.
                 'right-1' puts the last action's centre under the assistant toggle's in the top right corner: the page
                 margin ends 16px from the edge, so a 20px icon 4px inside it is centred 30px in, as the toggle is. -->
            <div v-if="$slots.actions || widthButtonIsShown" ref="actionsElement" class="absolute right-1 bottom-0 flex h-10 items-center gap-x-2">
                <!-- Width Button ─ Switches the detail between its narrow and wide widths, where the panel above offers
                     them. First, so the document's own actions keep their place. Named for what it does next, so it
                     takes no pressed state, and its arrow points the way the detail's left edge will move. Disabled,
                     not hidden, while the panel has no room for the two widths to differ. -->
                <ActionWrapper
                    v-if="widthButtonIsShown"
                    :aria-label="t(TEXT, gridDetailIsWide ? 'narrow.aria' : 'widen.aria')"
                    data-region="DetailWidthToggle"
                    :disabled="detailWidth?.canChange.value === false"
                    @click="handleToggleWidth"
                >
                    <component :is="gridDetailIsWide ? ArrowRightToLineIcon : ArrowLeftFromLineIcon" aria-hidden="true" class="size-5" :stroke-width="1.5" />
                </ActionWrapper>
                <slot name="actions" />
            </div>
        </div>

        <!-- Tags -->
        <div v-if="$slots.tags" class="mt-3 mb-6 flex flex-wrap gap-1.5">
            <slot name="tags" />
        </div>

        <!-- Content -->
        <slot />
    </div>
</template>
