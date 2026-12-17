<script setup lang="ts">
// A section's items in the manage dialog's sidebar. The section draws them, because it holds their state, and they are
// teleported to their place under the section's name.

// ── Local Framework
import { constructSectionListId, type ManageSectionId } from './manageSection';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { sectionId } = defineProps<{ sectionId: ManageSectionId }>();
defineSlots<{ default(): unknown }>();
</script>

<template>
    <!-- 'defer', because the sidebar can be rendered in the same pass as the section. -->
    <Teleport defer :to="`#${constructSectionListId(sectionId)}`">
        <slot />
    </Teleport>
</template>
