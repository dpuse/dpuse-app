<script setup lang="ts">
// The row under a task screen's tabs and tasks that says what the user is working on, such as a data view's connection,
// folders and item. Each screen works its crumbs out from the route, so the row shows the same thing whichever view or
// task is on screen, and does not change as one replaces another.

// ── External Dependencies & Registrations
import { useElementSize } from '@vueuse/core';
import { useRouter } from 'vue-router';
import { ArrowLeftIcon, EllipsisIcon } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';

// ── Local Framework
import { Menu } from '@/components/ui/menu';
import { t } from '@/state/locale';
import { TEXT } from './TaskTrail_.json';
import type { TaskTrailContent, TaskTrailItem } from './taskTrail';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { back, emptyText, items, label, lastItemLeadsBack, tooltip } = defineProps<TaskTrailContent>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const router = useRouter();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Screen readers skip a row that is only text, because the screen says the same things elsewhere, such as in the task
// bar.
const hasLinks = computed(() => back != null || items.some((item) => isLink(item)));
const lastItem = computed(() => items.at(-1));

// ── Compact ─ A trail too narrow for every name keeps its first and last crumbs and shows the ones between them as one
// '…', rather than as a row of clipped names that cannot be read. A hidden copy of the trail with every name in full
// measures the width it needs.
const navElement = useTemplateRef<HTMLElement>('nav');
const measureElement = useTemplateRef<HTMLElement>('measure');
const { width: navWidth } = useElementSize(navElement);
const { width: fullWidth } = useElementSize(measureElement);
const middleItems = computed(() => items.slice(1, -1));
const trailCanCompact = computed(() => back == null && middleItems.value.length > 0);
const trailIsCompact = computed(() => trailCanCompact.value && fullWidth.value > navWidth.value);
const shownItems = computed(() => (trailIsCompact.value ? items.filter((item) => !middleItems.value.includes(item)) : items));
// The '…' opens a menu of the crumbs it stands for, so each can still be reached. When none of them goes anywhere
// there is nothing to choose, so the '…' is text and its tooltip names them.
const middleItemsHaveLinks = computed(() => middleItems.value.some((item) => isLink(item)));
const middleItemsLabel = computed(() => middleItems.value.map((item) => item.label).join(' / '));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectMenuItem(item: TaskTrailItem): void {
    if (item.select) item.select();
    else if (item.to != null) void router.push(item.to);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function isLink(item: TaskTrailItem): boolean {
    return item.to != null || item.select != null;
}

// The last crumb is cut last, with an ellipsis, so as much of its name as fits stays in view. An earlier crumb takes
// a shrink factor large enough that it gives up all its width before the last crumb loses any. The last crumb names
// the current item, so it stays in the text colour even as a link, and only an underline on hover shows it can be
// clicked. With 'lastItemLeadsBack' the item on screen is not in the trail, so the last crumb is a link like the
// others. An earlier crumb is blue as a link and muted as text. Every link with a name underlines on hover, as the
// header's back link does, because a slightly darker blue is too small a change to notice. A link shown as its icon alone has no text to
// underline, so it takes the grey hover fill of an icon button instead, with the same padding and radius as a small
// 'IconButton'. A matching negative margin cancels the padding, so the fill has room without moving the crumbs. The
// trail clips its overflow, so long names can be cut short, and is widened by the same 7px on each side with padding
// and a negative margin, so an icon-only crumb at either end keeps its whole fill.
function constructItemClasses(item: TaskTrailItem, isLast: boolean): string[] {
    const isLabelHidden = item.isLabelHidden === true;
    const classes = [isLabelHidden ? 'flex flex-none items-center' : 'flex max-w-full min-w-0 items-center overflow-hidden'];
    if (!isLast && !isLabelHidden) classes.push('shrink-[1000000]');
    if (isLink(item)) {
        classes.push(
            'cursor-pointer transition-colors focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
            isLabelHidden
                ? '-m-1.75 rounded-lg p-1.75 hover:state-hover active:state-press'
                : isLast && !lastItemLeadsBack
                  ? 'text-content hover:underline hover:decoration-content/40 hover:underline-offset-2'
                  : 'text-accent hover:text-accent-hover hover:underline hover:decoration-accent-hover/40 hover:underline-offset-2'
        );
    } else if (!isLast) {
        classes.push('text-muted');
    }
    return classes;
}
</script>

<template>
    <nav
        ref="nav"
        :aria-hidden="hasLinks ? undefined : 'true'"
        :aria-label="label"
        class="relative -mx-1.75 flex h-full min-w-0 items-center overflow-hidden px-1.75"
        data-region="TaskTrail"
        :title="tooltip"
    >
        <!-- Back Button -->
        <template v-if="back && lastItem">
            <ActionWrapper
                :aria-label="t(TEXT, 'back.aria', { label: back.label })"
                class="flex h-10 min-w-0 shrink cursor-pointer items-center gap-x-2 text-muted transition-colors hover:text-content hover:underline hover:decoration-content/40 hover:underline-offset-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                @click="back.select()"
            >
                <ArrowLeftIcon aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
                <span class="min-w-0 truncate">{{ back.label }}</span>
            </ActionWrapper>
            <span aria-hidden="true" class="mx-1.5 flex-none text-subtle">/</span>
            <span class="min-w-0 flex-1 truncate text-muted">{{ lastItem.label }}</span>
        </template>

        <!-- Empty Text -->
        <span v-else-if="items.length === 0 && emptyText" class="min-w-0 truncate text-subtle italic">{{ emptyText }}</span>

        <!-- Crumbs ─ An icon-only crumb is named by its tooltip, because the icon alone may not say what it is. -->
        <template v-for="(item, index) in shownItems" v-else :key="item.id">
            <span v-if="index > 0" aria-hidden="true" class="mx-1.5 flex-none text-subtle">/</span>

            <!-- Hidden Crumbs ─ One '…' between the first and last crumbs, in place of the crumbs a narrow trail has no
                 room for. An icon-only control, so it takes the grey hover fill of an icon-only crumb. -->
            <template v-if="trailIsCompact && index === 1">
                <Menu.Root v-if="middleItemsHaveLinks" class="flex flex-none">
                    <template #trigger="{ triggerAttributes }">
                        <ActionWrapper
                            v-bind="triggerAttributes"
                            :aria-label="t(TEXT, 'hidden.aria')"
                            class="-m-1.75 flex flex-none cursor-pointer items-center rounded-lg p-1.75 hover:state-hover active:state-press"
                            data-region="TaskTrailHiddenToggle"
                            :title="middleItemsLabel"
                        >
                            <EllipsisIcon aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
                        </ActionWrapper>
                    </template>
                    <Menu.Content :label="t(TEXT, 'hiddenMenu.aria')">
                        <Menu.Item v-for="middleItem in middleItems" :key="middleItem.id" :is-disabled="!isLink(middleItem)" @select="handleSelectMenuItem(middleItem)">
                            {{ middleItem.label }}
                        </Menu.Item>
                    </Menu.Content>
                </Menu.Root>
                <span v-else class="flex flex-none items-center text-muted" data-region="TaskTrailHidden" :title="middleItemsLabel">
                    <EllipsisIcon aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
                </span>
                <span aria-hidden="true" class="mx-1.5 flex-none text-subtle">/</span>
            </template>

            <component
                :is="isLink(item) ? ActionWrapper : 'span'"
                :aria-label="item.isLabelHidden ? item.label : undefined"
                :class="constructItemClasses(item, index === shownItems.length - 1)"
                :title="item.isLabelHidden ? item.label : undefined"
                :to="item.to"
                @click="item.select?.()"
            >
                <ConfigIcon v-if="item.configIcon" class="size-5 flex-none" :icon="item.configIcon.icon" :icon-dark="item.configIcon.iconDark" />
                <component :is="item.icon" v-else-if="item.icon" aria-hidden="true" class="size-5 flex-none" :class="item.iconClass" :stroke-width="item.iconStrokeWidth ?? 1.5" />
                <span v-if="!item.isLabelHidden" class="block min-w-0 truncate" :class="{ 'ml-1': item.configIcon || item.icon }">{{ item.label }}</span>
            </component>
        </template>

        <!-- Measure ─ The crumbs with every name in full, invisible and out of the layout. 'w-max' stops the row
             shrinking to the trail's width, which is the width it is measured against. -->
        <div v-if="trailCanCompact" ref="measure" aria-hidden="true" class="pointer-events-none invisible absolute flex w-max items-center whitespace-nowrap">
            <template v-for="(item, index) in items" :key="item.id">
                <span v-if="index > 0" class="mx-1.5">/</span>
                <span v-if="item.configIcon || item.icon" class="size-5" />
                <span v-if="!item.isLabelHidden" :class="{ 'ml-1': item.configIcon || item.icon }">{{ item.label }}</span>
            </template>
        </div>
    </nav>
</template>
