<script setup lang="ts">
// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// A character a setting reads with, such as a quote or an escape character, drawn as an icon the way a value
// delimiter's is ('ValueDelimiterIcon'), so the settings in one list look alike.
const { character, isKeyCap } = defineProps<{
    character: string; // One or two characters. Two are set smaller, so they fit the same square.
    isKeyCap?: boolean; // Draws the character inside an outline, so a small one such as a quote reads as an icon.
}>();

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A character inside a key cap is set smaller than one drawn alone, to leave room for the outline.
function constructTextClass(): string {
    if (character.length > 1) return isKeyCap ? 'text-[0.5625rem]' : 'text-[0.625rem]';
    return isKeyCap ? 'text-xs' : 'text-[0.9375rem]';
}
</script>

<template>
    <!-- Character ─ A fixed 18px, as a value delimiter's mark is, so the two line up in a list of settings. -->
    <span
        aria-hidden="true"
        class="flex size-4.5 flex-none items-center justify-center rounded-[0.1875rem] text-muted"
        :class="{ 'border border-muted/60': isKeyCap }"
        data-region="CharacterIcon"
    >
        <!-- The character is drawn by CSS from an attribute, not as text, because a select shows its chosen option's
             text as its value, and the character would be read as part of the option's name. -->
        <span class="font-mono leading-none font-semibold before:content-[attr(data-mark)]" :class="constructTextClass()" :data-mark="character" />
    </span>
</template>
