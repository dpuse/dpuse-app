<script setup lang="ts">
// ── External Dependencies & Registrations
import { CheckIcon } from '@lucide/vue';

// ── DPUse Framework
import { DEFAULT_LOCALE_ID, type LocaleLabel } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { TaskBarItem } from './taskBar';
import { TEXT } from './TaskBar_.json';
import { localeId, t } from '@/state/locale';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { currentId, items = [] } = defineProps<{
    currentId?: string;
    items?: TaskBarItem[];
}>();

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A step's state, which its circle, label and the line after it show, as established step components such as Carbon's
// progress indicator do. Colour marks progress only: blue for the current step and done ones, grey for the rest. The
// labels stay neutral, because blue text means a link.
function constructStepStateId(item: TaskBarItem): 'available' | 'current' | 'done' | 'locked' {
    if (item.id === currentId) return 'current';
    if (item.disabled) return 'locked';
    return item.detail == null ? 'available' : 'done';
}

function constructMarkerClass(item: TaskBarItem): string {
    const classes = {
        available: 'border-muted bg-surface text-muted',
        current: 'border-accent bg-accent text-surface',
        done: 'border-accent bg-surface text-accent',
        locked: 'border-muted bg-surface text-muted opacity-50'
    };
    return classes[constructStepStateId(item)];
}

function constructLabelClass(item: TaskBarItem): string {
    const classes = { available: 'text-content', current: 'text-emphasis', done: 'text-content', locked: 'text-content opacity-50' };
    return classes[constructStepStateId(item)];
}

// A step that can be opened takes the grey hover fill, as the view buttons beside the bar do, because the bar is a
// control like tabs, not a row of links. The current step is already open and a locked one cannot be, so neither
// fills, and the current step shows the arrow. The fill has the view buttons' 7px padding, so it is as high as they are.
// A matching negative margin above and below keeps the row's height. Its ring is drawn inside, because the row scrolls
// and would clip one outside.
function constructStepClass(item: TaskBarItem): string {
    const classes = {
        available: 'hover:state-hover active:state-press',
        current: 'cursor-default',
        done: 'hover:state-hover active:state-press',
        locked: ''
    };
    const shrinkClass = item.id === currentId ? '@max-[30rem]:min-w-0' : '';
    return `group -my-1.75 flex items-start gap-x-1.5 rounded-md p-1.75 text-sm focus-visible:-outline-offset-2 ${shrinkClass} ${classes[constructStepStateId(item)]}`;
}

// A narrow bar shows only the current step's label, cut short if it still does not fit, because three labels and the
// views do not fit a 320px screen even cut to one letter each. The other steps show their circles alone. A wider bar
// shows every label.
function constructLabelVisibilityClass(item: TaskBarItem): string {
    return item.id === currentId ? 'truncate @max-[30rem]:min-w-0' : 'hidden @min-[30rem]:inline';
}

// The line turns blue once the step before it is done, so the row fills in from the left as progress does. Fainter
// before a locked step.
function constructConnectorClass(item: TaskBarItem, nextItem: TaskBarItem | undefined): string {
    if (constructStepStateId(item) === 'done') return 'bg-accent';
    return nextItem?.disabled === true ? 'bg-boundary-hover' : 'bg-subtle';
}

function describeStep(item: TaskBarItem): string {
    const parameters = { detail: item.detail ?? '', label: item.label, number: item.number };
    if (item.disabled) return t(TEXT, 'step.locked.aria', parameters);
    return t(TEXT, item.detail == null ? 'step.aria' : 'step.chosen.aria', parameters);
}

function localiseLine(line: LocaleLabel): string {
    return line[localeId.value] ?? line[DEFAULT_LOCALE_ID] ?? '';
}
</script>

<template>
    <!-- Steps ─ No scrolling of their own. The host scrolls them, with anything beside them, as one row, so each step is
         marked 'data-scroll-item' for the host's 'ScrollRow' to scroll to. The label length follows the nearest
         '@container' around the bar, which the host sets on the scrolling row, because the bar's own width is its
         content's. On a narrow bar the steps may shrink to the room left, so the current step's label is cut short
         rather than the row scrolling. -->
    <nav :aria-label="t(TEXT, 'steps.aria')" class="flex-none cursor-default @max-[30rem]:min-w-0 @max-[30rem]:flex-initial" data-region="TaskBar">
        <ol class="m-0 flex list-none items-center p-0 @max-[30rem]:min-w-0">
            <!-- 'relative' keeps each step's screen-reader text inside the scrolling row. Without it that text, which is
                 positioned absolutely, belongs to an ancestor outside the row instead, escapes the row's clipping, and
                 iOS Safari scrolls the whole page sideways to reach the steps past the right edge. -->
            <li v-for="(item, index) in items" :key="item.id" class="relative flex items-start" :class="{ '@max-[30rem]:min-w-0': item.id === currentId }" data-scroll-item>
                <!-- The current step stays a link, so it keeps its place in the tab order, but shows the arrow, because
                     selecting it opens the step already on screen and does nothing. -->
                <component
                    :is="item.disabled ? 'div' : ActionWrapper"
                    :aria-current="currentId === item.id ? 'step' : undefined"
                    :aria-disabled="item.disabled ? 'true' : undefined"
                    :class="constructStepClass(item)"
                    :to="item.to"
                >
                    <!-- Marker beside the label rather than above it, which keeps the bar to two lines. Solid blue for the
                         current step, a blue outline and a tick for a done one, a grey outline for one still to do, and that
                         outline dimmed for a locked step. -->
                    <div
                        aria-hidden="true"
                        class="flex size-5 flex-none items-center justify-center rounded-full border-[1.25px] text-xs font-semibold"
                        :class="constructMarkerClass(item)"
                    >
                        <!-- 'text-box' trims the font's empty space above and below the digits, so they sit in the middle of the circle. -->
                        <CheckIcon v-if="constructStepStateId(item) === 'done'" class="size-3" :stroke-width="3" />
                        <span v-else class="[text-box:trim-both_cap_alphabetic]">{{ item.number }}</span>
                    </div>

                    <!-- The full label once the bar itself is wide enough, which is not the same as the viewport being
                         wide: the bar sits in an app pane the splitter resizes. Narrower, the verb is dropped and only the
                         noun stays, and narrower still only the current step keeps it. Screen readers get the whole step
                         from the hidden text instead, so they hear the number and whether it is locked. -->
                    <span aria-hidden="true" class="leading-5 whitespace-nowrap" :class="[constructLabelClass(item), constructLabelVisibilityClass(item)]">
                        <span class="hidden @min-[40rem]:inline">{{ item.label }}</span>
                        <span class="@min-[40rem]:hidden">{{ localiseLine(item.labelLine2) }}</span>
                    </span>
                    <span class="sr-only">{{ describeStep(item) }}</span>
                </component>
                <!-- The connector leads to the next step, and the last step has none. It sits 4px from the label before it
                     and the circle after it, so the steps read as one sequence. The step's hover fill reaches 3px over its
                     end, and is translucent, so the line shows through. Shorter on a narrow bar, to leave room for the
                     current step's label. -->
                <span v-if="index < items.length - 1" aria-hidden="true" class="flex h-5 flex-none items-center">
                    <span class="-mx-0.75 h-[1.5px] w-5 rounded-full @min-[30rem]:w-8" :class="constructConnectorClass(item, items[index + 1])" />
                </span>
            </li>
        </ol>
    </nav>
</template>
