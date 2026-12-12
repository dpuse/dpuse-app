<script setup lang="ts">
// A page opened in the library. It fills the pane below the library's trail, which stays on screen, so the trail is
// the way back to the page's folder.

// ── External Dependencies & Registrations
import { computed, useTemplateRef, watch } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import { useDelayedPending } from '@/composables/useDelayedPending';
import { useKnowledgeBaseDocument } from './_knowledgeBase';
import { useQueryFailure } from '@/services/queryClient';
import { renderMarkdown, useMarkedTool } from '@/services/useMarkedTool';

// ── Static Components
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import PendingLabel from '@/components/ui/PendingLabel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'loading.text': { en: 'Loading…', es: 'Cargando…' }
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { slug, title } = defineProps<{ slug: string; title: string }>();

const emit = defineEmits<{ followLink: [url: string] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { data: documentMarkdown, error: documentError, isPending: documentIsPending, refetch: refetchDocument } = useKnowledgeBaseDocument(() => slug);
const { markedTool, failure: markedToolFailure, initialise: initialiseMarkedTool } = useMarkedTool();
const documentElement = useTemplateRef<HTMLDivElement>('document');

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const documentFailure = useQueryFailure(documentError);

// 'renderMarkdown' returns the raw markdown until the formatter has loaded, so a page that arrives first waits for it.
const documentIsLoading = computed(() => documentIsPending.value || markedTool.value == null);
const loadingLabelIsShown = useDelayedPending(documentIsLoading); // A page that arrives quickly never flashes the label.

// A screenshot in the guide is a PNG captured at twice its size on screen. Naming it as its own double-density source
// makes the browser show it at half its width in pixels, the size it has in the app, and so sharp on any display.
const documentHtml = computed(() => renderMarkdown(documentMarkdown.value ?? '').replaceAll(/<img src="([^"]+\.png)"/g, '<img src="$1" srcset="$1 2x"'));

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A list whose every item starts with one icon and then words has the icons as its markers, so it is marked for
// 'main.css' to drop its dots. A list with any other item keeps its dots, so no item loses its marker. The formatter's
// HTML cannot say which lists these are, so they are marked once the document is on the page, before it is painted.
watch(
    [documentHtml, documentElement],
    () => {
        const lists = documentElement.value?.querySelectorAll('ul') ?? [];
        for (const list of lists) {
            list.classList.toggle('is-icon-list', list.children.length > 0 && [...list.children].every((item) => hasOneLeadingIcon(item)));
        }
    },
    { flush: 'post' }
);

// A screenshot on the page can pass for part of the app around it. Each one is set in a figure, which 'main.css' puts
// on a grey mat, and its description shows below it as a caption. A screenshot sits alone in its paragraph, beside its
// copy for the dark appearance.
watch(
    [documentHtml, documentElement],
    () => {
        const paragraphs = documentElement.value?.querySelectorAll('p') ?? [];
        for (const paragraph of paragraphs) {
            const nodes = listContentNodes(paragraph);
            const screenshots = nodes.filter((node) => isScreenshot(node));
            if (screenshots.length === 0 || screenshots.length < nodes.length) continue;
            const figure = document.createElement('figure');
            figure.className = 'is-screenshot';
            figure.append(...screenshots);
            // The caption repeats the image's description, which a screen reader already reads from its 'alt'.
            const caption = document.createElement('figcaption');
            caption.ariaHidden = 'true';
            caption.textContent = screenshots[0].alt;
            figure.append(caption);
            paragraph.replaceWith(figure);
        }
    },
    { flush: 'post' }
);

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

// An item's content sits in a paragraph when the list has blank lines between its items.
function hasOneLeadingIcon(item: Element): boolean {
    const [firstNode] = listContentNodes(item);
    // An icon's copy for the dark appearance follows it, and the two count as one icon.
    const nodes = listContentNodes(firstNode instanceof HTMLParagraphElement ? firstNode : item).filter((node, index) => index === 0 || !isDarkIconCopy(node));
    return nodes.length > 1 && isIcon(nodes[0]) && !isIcon(nodes[1]);
}

// An element's content without the white space between its parts.
function listContentNodes(element: Element): ChildNode[] {
    return [...element.childNodes].filter((node) => !(node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() === ''));
}

// An SVG in a document is the icon of the control its words name. Any other image is a screenshot.
function isIcon(node: ChildNode | undefined): boolean {
    return node instanceof HTMLImageElement && node.src.endsWith('.svg');
}

// A Workbench diagram is also a PNG, but it fades out at its edges and is a drawing, not a screenshot.
function isScreenshot(node: ChildNode): node is HTMLImageElement {
    return node instanceof HTMLImageElement && node.src.endsWith('.png') && !node.src.includes('/images/workbench-');
}

function isDarkIconCopy(node: ChildNode): boolean {
    return node instanceof HTMLImageElement && node.src.endsWith('-dark.svg');
}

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
    <div class="flex min-h-0 flex-1 flex-col" data-region="LibraryDocumentPanel">
        <!-- Full width of the pane, so its scrollbar sits at the pane's edge rather than beside the article. The left
             padding matches the library's list, so the page lines up with the trail above it. -->
        <ScrollArea class="min-h-0 flex-1" scroll-area-padding-bottom="var(--vertical-scroll-bottom-screen-inset)" scroll-area-padding-left="var(--spacing-page)">
            <!-- Title and body are one column inside the scroller, so they scroll together and share a single measure. -->
            <div class="mx-auto max-w-prose pt-5">
                <!-- Title ─ The page's own heading, which the knowledge base leaves out of its content. It takes the
                     document styles, so a page here reads as every other document in the app does. -->
                <div class="dpuse-prose">
                    <h1>{{ title }}</h1>
                </div>

                <!-- Without the formatter a document would show as raw markdown, so its failure takes the page. -->
                <ErrorNotice v-if="markedToolFailure" :failures="[markedToolFailure]" @retry="handleRetryMarkedTool" />

                <ErrorNotice v-else-if="documentFailure" :failures="[documentFailure]" @retry="handleRetryDocument" />

                <!-- Loading ─ Nothing is shown under the title until the label is due. -->
                <template v-else-if="documentIsLoading">
                    <PendingLabel v-if="loadingLabelIsShown" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'loading.text')" />
                </template>

                <!-- The click is a link's, which a keyboard reaches and presses by itself, so the block needs no key
                     handler of its own. The HTML is sanitised by 'renderMarkdown'. The page's last block drops its
                     bottom margin, so the scroll area's padding alone sets the space under the page, as it does under
                     a Studio document. -->
                <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions, vue/no-v-html -->
                <div v-else ref="document" class="dpuse-prose *:last:mb-0" data-markdown @click="handleClickDocument" v-html="documentHtml" />
            </div>
        </ScrollArea>
    </div>
</template>
