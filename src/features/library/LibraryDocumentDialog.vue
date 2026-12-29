<script setup lang="ts">
// One library page shown in a dialog, for help opened from a screen that is itself a dialog. A dialog covers the
// panes, so the library pane cannot show beside it, and opening the pane would mean leaving the screen the user wants
// help with. The page opens over that screen and closes back to it. A link to another library page opens that page
// in the same dialog, and any other link opens a new tab. Mounted only while open.

// ── External Dependencies & Registrations
import { computed, ref } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './LibraryDocumentDialog_.json';
import { type KnowledgeBaseEntry, resolveKnowledgeBaseSlug, useKnowledgeBaseContents } from './_knowledgeBase';

// ── Static Components
import Dialog from '@/components/ui/dialog/Dialog.vue';
import LibraryDocumentPanel from './LibraryDocumentPanel.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { anchor = '', slug } = defineProps<{
    anchor?: string; // The heading to open the page at, by its anchor on the website.
    slug: string;
}>();

const emit = defineEmits<{ close: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { data: contents } = useKnowledgeBaseContents();
const followedSlug = ref<string>(); // The page a link in the dialog led to. None while the page the dialog opened with is shown.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// A page's markdown leaves out its title, which the library's contents hold. The title is empty until they load.
const titlesBySlug = computed(() => {
    const titles = new Map<string, string>();
    collectTitles(contents.value ?? [], titles);
    return titles;
});
const currentSlug = computed(() => followedSlug.value ?? slug);
const currentAnchor = computed(() => (followedSlug.value === undefined ? anchor : '')); // The anchor belongs to the page the dialog opened with.
const currentTitle = computed(() => titlesBySlug.value.get(currentSlug.value) ?? '');

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleClose(): void {
    emit('close');
}

function handleFollowLink(url: string): void {
    const linkedSlug = resolveKnowledgeBaseSlug(url);
    if (linkedSlug === undefined || !titlesBySlug.value.has(linkedSlug)) window.open(url, '_blank', 'noopener');
    else followedSlug.value = linkedSlug;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function collectTitles(entries: KnowledgeBaseEntry[], titles: Map<string, string>): void {
    for (const entry of entries) {
        if (entry.slug === undefined) collectTitles(entry.items ?? [], titles);
        else titles.set(entry.slug, entry.title ?? entry.label);
    }
}
</script>

<template>
    <Dialog is-open :title="t(TEXT, 'library.title')" @close="handleClose">
        <!-- Keyed by its page, so a page a link leads to starts at its top. -->
        <LibraryDocumentPanel :key="currentSlug" :anchor="currentAnchor" :slug="currentSlug" :title="currentTitle" @follow-link="handleFollowLink" />
    </Dialog>
</template>
