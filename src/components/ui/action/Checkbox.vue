<script setup lang="ts">
// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const checked = defineModel<boolean>({ required: true });
</script>

<template>
    <!-- Checkbox ─ 'self-start' and the top margin centre the box on the first line of the label beside it, whatever the
         row's own alignment, so it stays beside the first words when the label wraps. Each caller wraps it in a <label>
         or gives it an 'aria-label', which the lint rule can't see from here. -->
    <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -->
    <input
        v-model="checked"
        class="mt-[calc((1lh-0.875rem)/2)] size-3.5 flex-none self-start rounded accent-accent disabled:opacity-50"
        data-region="Checkbox"
        type="checkbox"
    />
</template>
