<script setup lang="ts" generic="T extends BaseConfig = BaseConfig">
// ── External Dependencies & Registrations
import type { RouteLocationRaw } from 'vue-router';
import { type Component, computed, useId } from 'vue';
import { FunnelIcon, InfoIcon, MoveRightIcon, PencilIcon, TrashIcon } from '@lucide/vue';

// ── DPUse Framework
import type { BaseConfig, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './ConfigCard_.json';
import { type Action, constructCardTitleRowHeight } from './configCard';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// A card's actions are neutral and flat: a grey border, their own white fill so they hold up on a hovered or selected
// card, and a darker fill on hover. No shadow and no blue fill, both kept for the page's floating primary action, so
// an action on one item never competes with it. 28px with a mouse, 34px on touch.
const ACTION_CLASSES = 'flex h-7 items-center justify-center rounded-full border border-zinc-300 bg-surface hover:state-hover pointer-coarse:h-8.5 dark:border-zinc-600';
const ROUND_ACTION_CLASSES = `${ACTION_CLASSES} w-7 pointer-coarse:w-8.5`;

// A compact row's actions are cells, as a toolbar's commands are: plain icon buttons with the grey hover fill, the full
// height of the row, 34px wide and with no gap between them, so a hover fill is part of the row rather than a button
// squeezed into it. The actions' group takes the row's right corners, so the last fill follows the row's curve. Its
// ring is drawn inside, because the list scrolls and would clip one outside.
const COMPACT_ACTION_CLASSES = 'flex w-8.5 items-center justify-center focus-visible:-outline-offset-2';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

interface Properties<T extends BaseConfig> {
    actions?: Action<T>[];
    categoryLabel?: string; // Bottom left, as muted text: what kind of thing the card is, for scanning and filtering.
    config: LocalisedConfig<T>;
    detailLineCount?: number; // How many lines the details hold, which sets the title row's height. Two by default.
    fallbackIcon?: Component; // Shown, in the muted text colour, when there is no icon to show, e.g. a folder.
    hidesIcon?: boolean; // No icon beside the label, e.g. where the details carry their own small icons.
    icon?: null | string; // Replaces the config's own icon, e.g. with that of the connector behind it.
    iconDark?: null | string;
    isCompact?: boolean;
    isDisabled?: boolean; // Dimmed and announced as unavailable, but still focusable, so the reason in the note can be found. The host ignores its clicks.
    isInert?: boolean; // Selected, and a click would change nothing, e.g. beside its open detail. Shows the default cursor and no hover, but stays focusable.
    onCategoryClick?: (config: LocalisedConfig<T>) => void; // Declared as a prop so the card can tell whether '@category-click' is bound.
    overline?: string; // Above the label, e.g. the kind of thing the card is: it is read before the name it classifies.
    prereleaseLabel?: string; // Top right, as a small amber tag, e.g. 'Beta': a caution about the version.
    selected?: boolean;
    to?: RouteLocationRaw;
}
const {
    actions = [],
    categoryLabel,
    config,
    detailLineCount = 2,
    fallbackIcon,
    hidesIcon,
    icon,
    iconDark,
    isCompact,
    isDisabled,
    isInert,
    onCategoryClick,
    overline,
    prereleaseLabel,
    selected,
    to
} = defineProps<Properties<T>>();

defineSlots<{
    details?: () => unknown; // Muted lines below the label, e.g. what a data view is built from. Makes the title row taller, by 'detailLineCount' lines.
    edge?: () => unknown; // Along the bottom edge of a full-size card, inside its border, e.g. a meter. Takes no room, so the card keeps its height.
    note?: () => unknown; // Small and muted, in the footer after the category, or at the end of a compact row, e.g. a step still to do.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const cardId = useId(); // Prefixes the ids of the actions' descriptions, which must be unique on the page.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const compactRowIsSelected = computed(() => isCompact && selected && !isDisabled);

// A selected compact row is marked as most design systems mark a selected nav item: the selected tint, as on selected
// cards and table rows, with its label in the darker emphasis colour. Not a blue label, because blue text means a link.
// Hover is a light grey, so it never looks like a selection. The list insets each row 8px from both its edges, and the
// row has a small radius, so the fill never runs into the panes and headers around it.
const compactRowClass = computed((): string => {
    if (isDisabled) return 'border-transparent';
    if (selected) return ['border-transparent state-selected', isInert ? '' : 'hover:state-selected-hover active:state-press'].join(' ');
    return 'border-transparent hover:state-hover-row active:state-press';
});

// On a selected row the grey hover fill would muddy the row's tint, so an action darkens the tint instead.
const actionClasses = computed(() => {
    if (!isCompact) return ROUND_ACTION_CLASSES;
    return `${COMPACT_ACTION_CLASSES} ${compactRowIsSelected.value ? 'hover:state-hover-on-selected active:state-press-on-selected' : 'hover:state-hover active:state-press'}`;
});

// A compact row shows its actions only while it is hovered, holds focus or is selected, as list rows in most design
// systems do, so the list reads as plain names. A touch screen has no hover, so it always shows them. They are hidden
// with opacity, not removed, so the keyboard still reaches them and focusing one shows them.
const actionsRowClass = computed(() =>
    isCompact && !compactRowIsSelected.value ? 'opacity-0 group-focus-within/card:opacity-100 group-hover/card:opacity-100 pointer-coarse:opacity-100' : undefined
);

const iconIsPresent = computed(() => !hidesIcon && [icon ?? config.icon, iconDark ?? config.iconDark].some((svg) => svg != null && svg !== ''));

// Listeners like '@click' from the host land on the card-activation button below rather than on the root, which
// carries no interactive semantics of its own.
defineOptions({ inheritAttrs: false });
</script>

<template>
    <!-- A full-size card is a fixed height, so every card in a virtualised grid row matches: a title row, then a footer
         row of category and actions, each 'h-7' in 'p-3' with a 'gap-y-3' between; an overline grows the title row to 'h-9' to fit its
         second line, and details grow it to fit their lines below the label, 68px for two. 'useCardRowHeight' in './configCard'
         states the same numbers, except the overline's, which no virtualised grid uses. Compact is a single plain list row. -->
    <div
        class="group/card relative flex size-full border"
        :class="[
            isCompact ? ['items-center gap-x-2 rounded-md pl-1.75', actions.length > 0 ? 'pr-0' : 'pr-2'] : 'flex-col gap-y-3 rounded-lg p-3', // 'pl-1.75' with the 1px border puts the icon on the 8px the row is inset by.
            // Compact is a plain list row rather than a boxed card: no border, and no fill until hovered or selected, as
            // 'compactRowClass' says. The border stays, transparent, so a row is the same size in every state. Hover and
            // press are layers over the card's own fill, as everywhere else in the app.
            isCompact
                ? compactRowClass
                : selected
                  ? ['border-selected-border bg-card state-selected', { 'hover:state-selected-hover': !isInert }]
                  : 'border-separator bg-card hover:border-boundary-hover hover:state-hover active:state-press dark:border-zinc-600 dark:hover:border-zinc-500'
        ]"
        data-region="ConfigCard"
    >
        <!-- Card activation, stretched to cover the card rather than wrapping its content. A 'button' or anchor may
             not contain other interactive content, and this is the one element here that is genuinely one — the
             actions below are real, independently focusable buttons, kept clickable by sitting above this in
             stacking order rather than inside it. The title shows the full label, which the row may truncate. -->
        <ActionWrapper
            :aria-disabled="isDisabled || undefined"
            :aria-label="overline ? `${overline}: ${config.label}` : config.label"
            class="absolute inset-0 z-10"
            :class="{ 'cursor-default': isInert, 'focus-visible:-outline-offset-2': isCompact }"
            :title="config.label"
            :to="to"
            v-bind="$attrs"
        />

        <!-- Header ─ One line only: the label truncates rather than wraps, because the card cannot grow. -->
        <div
            class="flex min-w-0 items-center gap-x-2"
            :class="[isCompact ? 'flex-1' : $slots.details ? 'flex-none' : overline ? 'h-9 flex-none' : 'h-7 flex-none', { 'opacity-50': isDisabled }]"
            :style="!isCompact && $slots.details ? { height: `${String(constructCardTitleRowHeight(detailLineCount))}px` } : undefined"
        >
            <!-- Icon -->
            <ConfigIcon v-if="iconIsPresent" :class="isCompact ? 'size-5' : 'size-7'" :icon="icon ?? config.icon" :icon-dark="iconDark ?? config.iconDark" />
            <component
                :is="fallbackIcon"
                v-else-if="fallbackIcon && !hidesIcon"
                aria-hidden="true"
                class="flex-none text-muted"
                :class="isCompact ? 'size-5' : 'size-7'"
                :stroke-width="1.5"
            />

            <!-- 'flex-1' gives the details the whole width of the card. Without it the column is only as wide as its widest
                 text, and details that hold a '@container' report no width, so they would be cut to the width of the label. -->
            <div class="flex min-w-0 flex-1 flex-col">
                <!-- Overline -->
                <div v-if="!isCompact && overline" class="flex min-w-0 items-center gap-x-1.5 text-xs leading-tight text-muted">
                    <span class="min-w-0 truncate">{{ overline }}</span>
                </div>

                <!-- Label ─ Medium weight above details, so it still leads the details text just below it. A selected
                     compact row has its label in the darker emphasis colour, not blue, because blue text means a link. The
                     weight stays the same, so a selected name never widens or truncates at a different point. A compact
                     row's label is 14px, as every list row's is. A card's stays 16px, because it is the card's title. -->
                <div
                    class="min-w-0 truncate leading-tight"
                    :class="[{ 'text-sm': isCompact }, compactRowIsSelected ? 'text-emphasis' : ['text-content', { 'font-medium': $slots.details }]]"
                >
                    {{ config.label }}
                </div>

                <!-- Details -->
                <div v-if="!isCompact && $slots.details" class="mt-1 min-w-0 text-sm leading-4.5 text-muted">
                    <slot name="details" />
                </div>
            </div>

            <!-- Pre-release tag - Square-cornered and small, so it reads as a label rather than a button. Short, so it
                 takes little from the title beside it. -->
            <span
                v-if="!isCompact && prereleaseLabel"
                class="ml-auto flex-none self-start rounded-sm bg-warning px-1.5 py-0.5 text-[11px] leading-none font-medium tracking-wide text-warning-text uppercase"
            >
                {{ prereleaseLabel }}
            </span>
        </div>

        <!-- Compact Note -->
        <span v-if="isCompact && $slots.note" class="flex-none text-xs text-muted"><slot name="note" /></span>

        <!-- Footer ─ The category on the left and the actions on the right. A compact row has no footer: the wrapper steps
             aside ('contents') and the actions join the end of the single row. -->
        <div
            v-if="isCompact ? actions.length > 0 : categoryLabel || $slots.note || actions.length > 0"
            :class="isCompact ? 'contents' : 'flex h-7 flex-none items-center gap-x-3 pointer-coarse:h-8.5'"
        >
            <!-- Category ─ Muted text, so it stays below the title in weight. When the host can filter by it, a pill: the
                 actions' round shape but shorter, with a lighter border and no fill, so it reads as a button without
                 outranking them. The border stays at rest because touch has no hover to reveal it. On hover it takes the
                 actions' border and fill and shows a funnel. -->
            <template v-if="!isCompact && categoryLabel">
                <ActionWrapper
                    v-if="onCategoryClick"
                    :aria-label="t(TEXT, 'filterByCategory.label', { category: categoryLabel })"
                    class="group relative z-20 flex h-6 min-w-0 items-center gap-x-1 rounded-full border border-zinc-200 px-2 text-xs text-muted hover:border-zinc-300 hover:state-hover hover:text-content dark:border-zinc-700 dark:hover:border-zinc-600"
                    :title="t(TEXT, 'filterByCategory.label', { category: categoryLabel })"
                    @click="onCategoryClick(config)"
                >
                    <span class="truncate">{{ categoryLabel }}</span>
                    <FunnelIcon aria-hidden="true" class="hidden size-3 flex-none group-hover:block group-focus-visible:block" :stroke-width="1.5" />
                </ActionWrapper>
                <span v-else class="min-w-0 truncate text-xs text-muted">{{ categoryLabel }}</span>
            </template>

            <!-- Note -->
            <span v-if="!isCompact && $slots.note" class="min-w-0 truncate text-xs text-muted"><slot name="note" /></span>

            <!-- Actions, raised above the card-activation button by stacking order rather than nested inside it, so each
                 keeps its own click instead of the card's. A compact row's actions reach over its 1px transparent border
                 to its outer edge, so they stand its full height and take its right corners. -->
            <div
                v-if="actions.length > 0"
                class="relative z-20 ml-auto flex flex-none"
                :class="[isCompact ? '-my-px -mr-px self-stretch overflow-hidden rounded-r-md' : 'items-center gap-x-1', actionsRowClass]"
            >
                <template v-for="action in actions" :key="action.typeId">
                    <ActionWrapper
                        v-if="action.typeId === 'rename'"
                        :aria-describedby="action.description ? `${cardId}-${action.typeId}` : undefined"
                        :aria-label="action.label ?? t(TEXT, 'rename.aria')"
                        :class="actionClasses"
                        @click="action.onClick(config)"
                    >
                        <PencilIcon aria-hidden="true" class="size-4 pointer-coarse:size-5" :stroke-width="1.75" />
                    </ActionWrapper>

                    <ActionWrapper
                        v-if="action.typeId === 'delete'"
                        :aria-describedby="action.description ? `${cardId}-${action.typeId}` : undefined"
                        :aria-label="action.label ?? 'Delete'"
                        :class="actionClasses"
                        @click="action.onClick(config)"
                    >
                        <TrashIcon aria-hidden="true" class="size-4 pointer-coarse:size-5" :stroke-width="1.75" />
                    </ActionWrapper>

                    <!-- Open, ending in the same arrow as the open button at the foot of the detail panel, because it does the
                         same thing; neutral rather than blue, because it ranks below the page's own action. -->
                    <ActionWrapper
                        v-if="action.typeId === 'open'"
                        :aria-describedby="action.description ? `${cardId}-${action.typeId}` : undefined"
                        :aria-label="action.label ?? 'Open'"
                        :class="actionClasses"
                        @click="action.onClick(config)"
                    >
                        <MoveRightIcon aria-hidden="true" class="size-4 text-accent pointer-coarse:size-5" :stroke-width="1.75" />
                    </ActionWrapper>

                    <ActionWrapper
                        v-if="action.typeId === 'info'"
                        :aria-describedby="action.description ? `${cardId}-${action.typeId}` : undefined"
                        :aria-label="action.label ?? 'Information'"
                        :class="actionClasses"
                        @click="action.onClick(config)"
                    >
                        <InfoIcon aria-hidden="true" class="size-4 pointer-coarse:size-5" :stroke-width="1.75" />
                    </ActionWrapper>
                </template>

                <!-- Descriptions for 'aria-describedby', which must point at an element in the page. -->
                <template v-for="action in actions" :key="`${action.typeId}-description`">
                    <span v-if="action.description" :id="`${cardId}-${action.typeId}`" class="sr-only">{{ action.description }}</span>
                </template>
            </div>
        </div>

        <!-- Edge ─ Clipped to the card's rounded corners, so a bar along the bottom follows their curve. 'rounded-[7px]'
             is the card's 8px radius less its 1px border. Clicks pass through to the card. -->
        <div v-if="!isCompact && $slots.edge" class="pointer-events-none absolute inset-0 overflow-hidden rounded-[7px]">
            <slot name="edge" />
        </div>
    </div>
</template>
