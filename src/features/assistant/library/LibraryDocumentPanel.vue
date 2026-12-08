<script setup lang="ts">
// A document opened from the library, filling that pane and stopping at its edge — the chat beside it carries on. A
// document is what the user came for, so it takes the pane outright: an opaque surface, no scrim and no raised card,
// because there is nothing to see behind it and a floating panel would only shrink what there is to read.
//
// Not built from 'Dialog': that promotes its element with 'showModal', which puts it in the browser's top layer
// over the entire viewport, and this has to stay inside one pane.

// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import { useKnowledgeBaseDocument } from './_knowledgeBase';
import { useQueryFailure } from '@/services/queryClient';
import { renderMarkdown, useMarkedTool } from '@/services/useMarkedTool';

// ── Static Components
import CloseButton from '@/components/ui/action/CloseButton.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import PendingLabel from '@/features/assistant/_components/PendingLabel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import Tag from '@/components/ui/Tag.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'close.aria': { en: 'Close the document', es: 'Cerrar el documento' },
    'loading.text': { en: 'Loading…', es: 'Cargando…' }
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { slug, source, title, typeLabel } = defineProps<{ slug: string; source: string; title: string; typeLabel: string }>();

const emit = defineEmits<{ close: []; followLink: [url: string] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { data: documentMarkdown, error: documentError, isPending: documentIsPending, refetch: refetchDocument } = useKnowledgeBaseDocument(() => slug);
const { failure: markedToolFailure, initialise: initialiseMarkedTool } = useMarkedTool();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const documentFailure = useQueryFailure(documentError);

// A screenshot in the guide is a PNG captured at twice its size on screen. Naming it as its own double-density source
// makes the browser show it at half its width in pixels, the size it has in the app, and so sharp on any display.
const documentHtml = computed(() => renderMarkdown(documentMarkdown.value ?? '').replaceAll(/<img src="([^"]+\.png)"/g, '<img src="$1" srcset="$1 2x"'));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetryMarkedTool(): void {
    void initialiseMarkedTool();
}

function handleRetryDocument(): void {
    void refetchDocument();
}

// Links in a document are not followed by the browser, which would replace the app with the page. The library is told
// the address and decides whether it opens another document or a new tab. A link to a heading on the same page scrolls
// to that heading.
function handleClickDocument(event: MouseEvent): void {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (link == null) return;
    event.preventDefault();
    const href = link.getAttribute('href') ?? '';
    if (href.startsWith('#')) {
        showHeading(event.currentTarget, decodeURIComponent(href.slice(1)));
        return;
    }
    emit('followLink', link.href);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A link to a heading names it by the anchor the website gives it. The formatter gives headings no ids, so the heading
// is found by working out that anchor from its words. Focus moves to the heading too, as the browser's own in-page links
// do, so a keyboard user carries on reading from there.
function showHeading(documentElement: EventTarget | null, anchor: string): void {
    if (!(documentElement instanceof Element)) return;
    const headings = documentElement.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6');
    const heading = [...headings].find((element) => constructHeadingAnchor(element.textContent) === anchor);
    if (heading == null) return;
    heading.setAttribute('tabindex', '-1'); // Lets the heading take focus from code without adding it to the tab order.
    heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
}

// The same anchor VitePress gives a heading on the website, worked out from the heading's words alone. VitePress also
// drops control characters, which a heading's text never holds.
function constructHeadingAnchor(text: string): string {
    return text
        .normalize('NFKD')
        .replaceAll(/[\u{300}-\u{36F}]/gu, '')
        .replaceAll(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, '-')
        .replaceAll(/-{2,}/g, '-')
        .replaceAll(/^-+|-+$/g, '')
        .replace(/^(\d)/, '_$1')
        .toLowerCase();
}
</script>

<template>
    <div class="absolute inset-0 z-30 flex flex-col bg-surface" data-region="LibraryDocumentPanel">
        <!-- 'z-30' clears the library's search field at 'z-20', which floats over the page this covers. Sealed into the
             layout's '@container' stacking context, clear of the app-level ladder. -->

        <!-- Full width of the pane, so its scrollbar sits at the pane's edge rather than beside the article. -->
        <ScrollArea class="min-h-0 flex-1">
            <!-- Heading and body are one column inside the scroller, so they scroll together and share a single
                 measure. Declared once and on one element, which is also what keeps it one width: 'max-w-prose' is
                 65ch, and 'ch' resolves against the font size of whatever element carries it, so the same class written
                 on both a 'text-sm' body and a heading above it yields two different widths. -->
            <div class="mx-auto max-w-prose p-4">
                <header class="border-b border-separator pr-10 pb-3">
                    <div class="flex max-w-full items-center gap-x-2">
                        <Tag :text="typeLabel" />
                        <h2 class="truncate font-medium text-emphasis">{{ title }}</h2>
                    </div>
                    <p class="mt-1 truncate text-xs text-subtle">{{ source }}</p>
                </header>

                <div class="pt-4 text-sm">
                    <!-- Without the formatter a document would show as raw markdown, so its failure takes the page. -->
                    <ErrorNotice v-if="markedToolFailure" :failures="[markedToolFailure]" @retry="handleRetryMarkedTool" />

                    <ErrorNotice v-else-if="documentFailure" :failures="[documentFailure]" @retry="handleRetryDocument" />

                    <PendingLabel v-else-if="documentIsPending" class="py-8 text-center text-muted" :label="t(TEXT, 'loading.text')" />

                    <!-- The click is a link's, which a keyboard reaches and presses by itself, so the block needs no key
                         handler of its own. The HTML is sanitised by 'renderMarkdown'. -->
                    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions, vue/no-v-html -->
                    <div v-else class="dpuse-prose" @click="handleClickDocument" v-html="documentHtml" />
                </div>
            </div>
        </ScrollArea>

        <!-- Pinned rather than carried in the heading, which now scrolls away: a document that cannot be dismissed
             without scrolling back to the top is a trap. -->
        <CloseButton :aria-label="t(TEXT, 'close.aria')" class="absolute top-3 right-3 bg-surface shadow-md" @click="emit('close')" />
    </div>
</template>
