<script setup lang="ts">
// ── External Dependencies & Registrations
import { CheckIcon, DownloadIcon, LoaderCircleIcon } from '@lucide/vue';

// ── Local Framework
import type { SelectOption } from './SelectInput.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LOAD_STATE_ICONS = { loaded: CheckIcon, loading: LoaderCircleIcon, notLoaded: DownloadIcon };

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// An option's tag in 'OptionList', at the right end of its label line, with a mark before it when the option says
// whether what the tag names is loaded.
const { option } = defineProps<{
    option: SelectOption;
}>();
</script>

<template>
    <!-- Small and pale, and darker on a hovered or selected row, because the paler grey is too faint over a row's fill.
         The tag's text keeps the label's baseline, and the mark is centred on the line. -->
    <span
        class="flex flex-none items-baseline gap-x-1 text-xs text-subtle in-data-[state=checked]:text-muted in-[[role=option]:hover]:text-muted"
        data-region="OptionListTag"
        :title="option.tagTitle"
    >
        <!-- Mark ─ One mark is always shown for a tag with a load state, and only its shape changes, so the tag never
             moves as the state does. Seen only, because the tag's title says the same in words. A mark fades into the
             next over 150ms, so a change of state does not flicker. The mark that is leaving is laid over the one
             arriving, so the two share the one place. Reduced motion swaps them at once. -->
        <span v-if="option.tagLoadStateId" class="relative size-3.5 flex-none self-center">
            <Transition
                enter-active-class="transition-opacity duration-150 motion-reduce:transition-none"
                enter-from-class="opacity-0"
                leave-active-class="absolute inset-0 transition-opacity duration-150 motion-reduce:transition-none"
                leave-to-class="opacity-0"
            >
                <component
                    :is="LOAD_STATE_ICONS[option.tagLoadStateId]"
                    :key="option.tagLoadStateId"
                    aria-hidden="true"
                    class="block size-3.5"
                    :class="{ 'animate-spin': option.tagLoadStateId === 'loading' }"
                    :stroke-width="2"
                />
            </Transition>
        </span>

        <!-- A screen reader reads the title's whole phrase in place of the tag, so it hears the load state too. -->
        <span :aria-hidden="option.tagTitle ? 'true' : undefined">{{ option.tag }}</span>
        <span v-if="option.tagTitle" class="sr-only">{{ option.tagTitle }}</span>
    </span>
</template>
