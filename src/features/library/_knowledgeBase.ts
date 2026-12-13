// ── External Dependencies & Registrations
import MiniSearch from 'minisearch';
import { computed, type ComputedRef, markRaw, type MaybeRefOrGetter, type Ref, toValue } from 'vue';
import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query';

// ── DPUse Framework
import { AppError, KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS } from '@dpuse/dpuse-shared';

// ── Local Framework
import { renderMarkdown } from '@/services/useMarkedTool';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One entry in the knowledge base's contents: a page, which has a slug and a title, or a group of entries, which has
// items. The contents follow the DPUse website: a group for each section of its top navigation, holding its sidebar.
export interface KnowledgeBaseEntry {
    id: string; // Unique among the entries of one group.
    label: string;
    slug?: string;
    title?: string;
    items?: KnowledgeBaseEntry[];
}

// One section of a page that matches a search, as the DPUse website's own search lists it.
export interface KnowledgeBaseSearchResult {
    id: string; // The section's address on the website, which no other section shares.
    slug: string; // The page the section is on.
    anchor: string; // The anchor the website gives the section's heading.
    titles: string[]; // The page's title, then each heading down to the section's own.
    terms: string[]; // The words on the page that matched, so they can be marked where they show.
    score: number;
}

// A run of text that is, or is not, one of the words a search matched.
export interface KnowledgeBaseTextPart {
    text: string;
    isMatch: boolean;
}

// A match as MiniSearch returns it for the website's index, which stores each section's heading and the headings above.
interface KnowledgeBaseSearchMatch {
    id: string;
    score: number;
    terms: string[];
    title: string;
    titles: string[];
}

interface KnowledgeBaseSearch {
    results: ComputedRef<KnowledgeBaseSearchResult[]>; // Best first. Empty until the search index has loaded.
    error: Ref<Error | null>;
    isPending: Ref<boolean>; // The search index has not loaded yet.
    refetch: () => Promise<unknown>;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const SITE_URL = 'https://www.dpuse.app/';
const KNOWLEDGE_BASE_URL = `${SITE_URL}kb`; // Static files dpuse-kb publishes with the website, which cost nothing per request.

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// The knowledge base changes only when dpuse-kb is released, so each answer is kept for the rest of the session. It never
// goes stale ('staleTime'), and is not dropped while nothing on screen reads it ('gcTime'), as it would be after five
// minutes by default.

export function useKnowledgeBaseContents(): UseQueryReturnType<KnowledgeBaseEntry[], Error> {
    return useQuery({
        queryKey: ['knowledgeBase', 'contents'],
        queryFn: async ({ signal }) => {
            const response = await fetchKnowledgeBase('/nav.json', 'Failed to load the library’s contents.', 'useKnowledgeBaseContents', { signal });
            return (await response.json()) as KnowledgeBaseEntry[];
        },
        gcTime: Infinity,
        staleTime: Infinity
    });
}

// A page's markdown, as dpuse-kb prepared it: every link and image carries its full address on the website.
export function useKnowledgeBaseDocument(slug: MaybeRefOrGetter<string>): UseQueryReturnType<string, Error> {
    return useQuery(() => ({
        queryKey: ['knowledgeBase', 'document', toValue(slug)],
        queryFn: async ({ signal }): Promise<string> => {
            const response = await fetchKnowledgeBase(`/doc/${toValue(slug)}.md`, 'Failed to load the document.', 'useKnowledgeBaseDocument', { signal });
            return await response.text();
        },
        gcTime: Infinity,
        staleTime: Infinity
    }));
}

// The sections that match a query, best first. The search runs in the browser, over the DPUse website's own search
// index, which is fetched once, so results follow each key without a request and a search finds the same as on the
// website. The index is fetched only once 'isWanted' is set, so a user who never searches never fetches it.
export function useKnowledgeBaseSearch(query: MaybeRefOrGetter<string>, isWanted: MaybeRefOrGetter<boolean>): KnowledgeBaseSearch {
    const {
        data: searchIndex,
        error,
        isPending,
        refetch
    } = useQuery(() => ({
        queryKey: ['knowledgeBase', 'searchIndex'],
        queryFn: async ({ signal }): Promise<MiniSearch> => {
            const response = await fetchKnowledgeBase('/search-index.json', 'Failed to search the library.', 'useKnowledgeBaseSearch', { signal });
            // VitePress built and saved the index for the website, so it is loaded as saved, with the website's
            // options.
            const index = MiniSearch.loadJSON(await response.text(), KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS);
            return markRaw(index); // Kept out of Vue's reactivity, which would wrap every part of the index for nothing.
        },
        enabled: toValue(isWanted),
        gcTime: Infinity,
        staleTime: Infinity
    }));

    // The index holds an entry for each section of each page, named by the section's address on the website. Its
    // headings are stored as HTML, so each is read as the text it shows.
    const results = computed((): KnowledgeBaseSearchResult[] => {
        const matches = (searchIndex.value?.search(toValue(query)) ?? []) as unknown as KnowledgeBaseSearchMatch[];
        const sectionResults: KnowledgeBaseSearchResult[] = [];
        for (const { id, score, terms, title, titles } of matches) {
            const [pagePath = '', anchor = ''] = id.split('#', 2);
            const slug = resolveKnowledgeBaseSlug(new URL(pagePath, SITE_URL).href);
            if (slug !== undefined) sectionResults.push({ id, slug, anchor, titles: [...titles, title].map((heading) => readHtmlText(heading)), terms, score });
        }
        return sectionResults;
    });

    return { results, error, isPending, refetch };
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The slug of the page a website address points to, so a link in one document can open another in the library. The
// guide's pages are published under 'guide/' and every other section's at its own path, so only 'guide/' is dropped. A
// folder's address stands for its 'index' page, and a page's address may end in '.html', as the website's own links
// and search index write it. An address off the website has no slug.
export function resolveKnowledgeBaseSlug(url: string): string | undefined {
    if (!url.startsWith(SITE_URL)) return undefined;
    const [sitePath = ''] = url.slice(SITE_URL.length).split(/[#?]/, 1);
    const path = sitePath.replace(/\.html$/, '').replace(/^guide\//, '');
    return path === '' || path.endsWith('/') ? `${path}index` : path;
}

// The anchor VitePress gives a heading on the website, worked out from the heading's words alone. VitePress also drops
// control characters, which a heading's text never holds.
export function constructKnowledgeBaseAnchor(text: string): string {
    return text
        .normalize('NFKD')
        .replaceAll(/[\u{300}-\u{36F}]/gu, '')
        .replaceAll(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, '-')
        .replaceAll(/-{2,}/g, '-')
        .replaceAll(/^-+|-+$/g, '')
        .replace(/^(\d)/, '_$1')
        .toLowerCase();
}

// A page's markdown as HTML. A screenshot in the guide is a PNG captured at twice its size on screen. Naming it as its
// own double-density source makes the browser show it at half its width in pixels, the size it has in the app, and so
// sharp on any display.
export function renderKnowledgeBaseDocument(markdown: string): string {
    return renderMarkdown(markdown).replaceAll(/<img src="([^"]+\.png)"/g, '<img src="$1" srcset="$1 2x"');
}

// A text cut at every place one of a search's matched words shows in it, whatever its case, so those places can be
// marked, as the website's search marks them. The longest word is tried first, so a word is marked whole where a
// shorter one starts it.
export function splitKnowledgeBaseMatches(text: string, terms: string[]): KnowledgeBaseTextPart[] {
    if (terms.length === 0) return [{ text, isMatch: false }];
    const alternatives = terms.toSorted((left, right) => right.length - left.length).map((term) => term.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`));
    const parts: KnowledgeBaseTextPart[] = [];
    let end = 0;
    const matches = text.matchAll(new RegExp(alternatives.join('|'), 'gi'));
    for (const match of matches) {
        if (match.index > end) parts.push({ text: text.slice(end, match.index), isMatch: false });
        parts.push({ text: match[0], isMatch: true });
        end = match.index + match[0].length;
    }
    if (end < text.length) parts.push({ text: text.slice(end), isMatch: false });
    return parts;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The text a piece of HTML shows, such as 'A & B' for 'A &amp; B'. The HTML is parsed into a document of its own, so
// nothing in it runs or loads.
function readHtmlText(html: string): string {
    return new DOMParser().parseFromString(html, 'text/html').body.textContent;
}

async function fetchKnowledgeBase(path: string, failureMessage: string, functionName: string, init: RequestInit): Promise<Response> {
    const locator = `dpuse-app._knowledgeBase.${functionName}`;
    let response: Response;
    try {
        response = await fetch(`${KNOWLEDGE_BASE_URL}${path}`, init);
    } catch (error) {
        throw new AppError(failureMessage, locator, { data: { typeId: 'handled' }, cause: error });
    }
    if (!response.ok) throw new AppError(failureMessage, `${locator}.${String(response.status)}`, { data: { typeId: 'handled' } });
    return response;
}
