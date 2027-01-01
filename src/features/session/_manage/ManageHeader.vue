<script setup lang="ts">
// The header over a section's details in the manage dialog. It names the section, with the section's icon, and does not
// change while the user moves through the section. The trail under it says where they are: the page the sidebar item
// shows, then each item opened inside it. The Workspace icon at its start leads back to the sidebar on a narrow dialog. A
// section with a single page starts no trail of its own, so the icon is alone.

// ── External Dependencies & Registrations
import { computed, inject } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import type { TaskTrailContent } from '@/components/ui/taskTrail';
import { TEXT } from './ManageHeader_.json';
import { manageContextKey, manageTrailKey } from './manageSection';

// ── Static Components
import TaskTrail from '@/components/ui/TaskTrail.vue';
import WorkspaceIcon from '@/components/icons/WorkspaceIcon.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const manageContext = inject(manageContextKey, null); // Absent in a unit test of a section by itself.
const manageTrail = inject(manageTrailKey, null);

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const currentSection = computed(() => manageContext?.currentSection.value);

// A wide dialog shows the sidebar beside the details, so the Workspace icon has nowhere to lead and is text. A crumb
// leads back to its own level by closing the item open at the next one. The last crumb is where the user is, so it is
// text.
const trail = computed((): TaskTrailContent => {
    const levels = Object.entries(manageTrail?.levels.value ?? {})
        .toSorted(([depthA], [depthB]) => Number(depthA) - Number(depthB))
        .flatMap(([, level]) => (level ? [level] : []));
    const crumbs = manageTrail ? [manageTrail.page(), ...levels.map((level) => level.crumb)] : [];
    const isNarrow = manageContext?.isNarrow.value === true;
    return {
        items: [
            {
                icon: WorkspaceIcon,
                iconClass: isNarrow ? undefined : 'text-muted', // Muted even when it is alone, and so the last crumb, which the trail does not mute.
                id: 'manageSidebar',
                isLabelHidden: true,
                label: t(TEXT, 'workspace.aria'),
                ...(isNarrow && { select: manageContext.closeDetail })
            },
            ...crumbs.map((crumb, index) => ({ id: `manageLevel${String(index)}:${crumb.id}`, label: crumb.label, select: levels[index]?.leave }))
        ],
        label: t(TEXT, 'trail.aria')
    };
});
</script>

<template>
    <!-- One line, under the trail, and none between the section's name and the trail, as in the library's header. The
         name's row is 55px high, as every dialog's header is, so the name, its icon and the dialog's close button are
         placed as in any other dialog, and the right padding keeps the name clear of that button. The trail's row is
         added under it, so only the trail makes this header taller. The trail is drawn 12px up into the name's row, so
         the two rows read as one header, and has 6px under it before the line, as the library's trail has. 'bg-card' is
         the fill of every dialog's header: the body's white in the light appearance, and in the dark one a grey lighter
         than the body, which marks the dialog from the near-black page. -->
    <div class="flex flex-none flex-col border-b border-separator bg-card pb-1.5" data-region="ManageHeader">
        <div class="flex h-13.75 flex-none items-center gap-x-2 pr-14 pl-page">
            <template v-if="currentSection">
                <component :is="currentSection.icon" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                <h2 class="min-w-0 truncate text-lg font-medium">{{ currentSection.label }}</h2>
            </template>
        </div>
        <div class="-mt-3 flex h-8.5 flex-none items-center px-page text-sm">
            <TaskTrail class="min-w-0 flex-1" v-bind="trail" />
        </div>
    </div>
</template>
