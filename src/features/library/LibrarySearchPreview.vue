<script setup lang="ts">
// The content of the section a search result names, shown under the result with the words that matched marked, as the
// DPUse website's search shows it. The search index holds no content, so the preview is cut from the section's page,
// which is fetched once and kept, as it is when the page is opened.

// ── External Dependencies & Registrations
import { computed, useTemplateRef, watch } from 'vue';

import { t } from '@/state/locale';
import { TEXT } from './LibrarySearchPreview_.json';

// ── Local Framework
import { useMarkedTool } from '@/services/useMarkedTool';
import { constructKnowledgeBaseAnchor, renderKnowledgeBaseDocument, splitKnowledgeBaseMatches, useKnowledgeBaseDocument } from './_knowledgeBase';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { anchor, isOpeningSection, slug, terms } = defineProps<{
    anchor: string; // The anchor the website gives the section's heading.
    isOpeningSection: boolean; // The section is the one under the page's title, which the page's document leaves out.
    slug: string;
    terms: string[]; // The words that matched the search.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { data: documentMarkdown, error: documentError } = useKnowledgeBaseDocument(() => slug);
const { markedTool, failure: markedToolFailure, initialise: initialiseMarkedTool } = useMarkedTool();
const previewElement = useTemplateRef<HTMLDivElement>('preview');

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// The section runs from its heading to the next heading of any level, as it does in the website's search index. Empty
// until the page and the formatter have loaded, and for a section with nothing under its heading. The page is parsed
// into a document of its own, so cutting the section out of it loads none of its images.
const previewHtml = computed((): string => {
    if (documentMarkdown.value === undefined || markedTool.value == null) return '';
    const page = new DOMParser().parseFromString(renderKnowledgeBaseDocument(documentMarkdown.value), 'text/html').body;
    const headings = [...page.querySelectorAll('h1, h2, h3, h4, h5, h6')];
    const heading = headings.find((element) => constructKnowledgeBaseAnchor(element.textContent) === anchor);
    if (heading === undefined && !isOpeningSection) return '';

    const section = page.ownerDocument.createElement('div');
    let element = heading === undefined ? page.firstElementChild : heading.nextElementSibling;
    while (element !== null && !/^H[1-6]$/.test(element.tagName)) {
        const nextElement = element.nextElementSibling;
        section.append(element);
        element = nextElement;
    }
    markMatches(section);
    return [...section.children].map((child) => child.outerHTML).join('');
});

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A search can be the first thing in a session to need the formatter, before a library page or the chat has loaded it,
// so the preview starts the load. A failed load is left alone, because each preview would report the failure again.
if (markedTool.value == null && markedToolFailure.value == null) void initialiseMarkedTool();

// The preview is a few lines tall, so it starts at the first matched word, not at the top of a section whose match is
// further down. Only the preview scrolls, by its own measure, so the list of results stays where it is.
watch(
    [previewHtml, previewElement],
    () => {
        const element = previewElement.value;
        const mark = element?.querySelector('mark');
        if (element == null || mark == null) return;
        const markOffset = mark.getBoundingClientRect().top - element.getBoundingClientRect().top;
        element.scrollTop += markOffset - (element.clientHeight - mark.offsetHeight) / 2;
    },
    { flush: 'post' }
);

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Wraps each matched word in the section's text in a 'mark'. Only text is changed, so a word inside a tag's own
// attributes, such as a link's address, is left alone.
function markMatches(section: HTMLElement): void {
    const walker = section.ownerDocument.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    const textNodes: Node[] = [];
    while (walker.nextNode() !== null) textNodes.push(walker.currentNode);
    for (const textNode of textNodes) {
        const parts = splitKnowledgeBaseMatches(textNode.textContent ?? '', terms);
        if (parts.every((part) => !part.isMatch)) continue;
        const nodes = parts.map((part) => {
            if (!part.isMatch) return part.text;
            const mark = section.ownerDocument.createElement('mark');
            mark.textContent = part.text;
            return mark;
        });
        (textNode as ChildNode).replaceWith(...nodes);
    }
}
</script>

<template>
    <p v-if="documentError != null || markedToolFailure != null" class="mt-1 text-xs text-subtle" data-region="LibrarySearchPreview">{{ t(TEXT, 'unavailable.text') }}</p>

    <!-- Preview ─ In smaller text than a page, as the website's search shows it. Clipped to a few lines, with its top and bottom edges faded so the cut reads as more content, not as
         the end of it. The fade is a mask, not a gradient over the text, so it works on the row's hover fill too. The
         padding keeps the first and last lines clear of the fade. 'inert' takes the preview's links out of reach,
         because the whole row opens the section. The HTML is sanitised by 'renderMarkdown'. -->
    <!-- eslint-disable vue/no-v-html -->
    <div
        v-else-if="previewHtml !== ''"
        ref="preview"
        class="dpuse-prose mt-1 max-h-35 overflow-hidden mask-[linear-gradient(transparent,black_0.5rem,black_calc(100%-1rem),transparent)] py-2 **:text-[0.8rem]! **:leading-[130%]! *:first:mt-0"
        data-markdown
        data-region="LibrarySearchPreview"
        inert
        v-html="previewHtml"
    />
    <!-- eslint-enable vue/no-v-html -->
</template>
