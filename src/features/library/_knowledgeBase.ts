// ── External Dependencies & Registrations
import { computed, type ComputedRef, markRaw, type MaybeRefOrGetter, type Ref, toValue } from 'vue';
import MiniSearch, { type SearchOptions } from 'minisearch';
import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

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

export interface KnowledgeBaseSearchResult {
    slug: string;
    score: number;
}

// One page as it is searched, as dpuse-kb's ingest prepared it: its words without their markup.
interface KnowledgeBaseSearchDocument {
    slug: string;
    title: string;
    headings: string; // The page's section headings, one to a line.
    text: string;
}

interface KnowledgeBaseSearch {
    results: ComputedRef<KnowledgeBaseSearchResult[]>; // Best first. Empty until the search index has loaded.
    error: Ref<Error | null>;
    isPending: Ref<boolean>; // The search index has not loaded yet.
    refetch: () => Promise<unknown>;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const SITE_URL = 'https://www.dpuse.app/';
const KNOWLEDGE_BASE_URL = 'https://api.dpuse.app/kb';

// A word matches from its first letters and with a letter or two wrong, and a page must match every word typed, so the
// list narrows as the user types. A match in a page's title counts most, then one in its headings.
const SEARCH_OPTIONS: SearchOptions = { boost: { title: 4, headings: 2 }, combineWith: 'AND', fuzzy: 0.2, prefix: true };

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// The knowledge base changes only when dpuse-kb is released, so each answer is kept for the rest of the session.

export function useKnowledgeBaseContents(): UseQueryReturnType<KnowledgeBaseEntry[], Error> {
    return useQuery({
        queryKey: ['knowledgeBase', 'contents'],
        queryFn: async ({ signal }) => {
            const response = await fetchKnowledgeBase('/nav', 'Failed to load the library’s contents.', 'useKnowledgeBaseContents', { signal });
            return (await response.json()) as KnowledgeBaseEntry[];
        },
        staleTime: Infinity
    });
}

// A page's markdown, as dpuse-kb's ingest prepared it: every link and image carries its full address on the website.
export function useKnowledgeBaseDocument(slug: MaybeRefOrGetter<string>): UseQueryReturnType<string, Error> {
    return useQuery(() => ({
        queryKey: ['knowledgeBase', 'document', toValue(slug)],
        queryFn: async ({ signal }): Promise<string> => {
            const response = await fetchKnowledgeBase(`/doc/${toValue(slug)}`, 'Failed to load the document.', 'useKnowledgeBaseDocument', { signal });
            return await response.text();
        },
        staleTime: Infinity
    }));
}

// The pages that match a query, best first. The search runs in the browser, over an index of every page's words that
// is fetched once, so results follow each key without a request. The index is fetched only once 'isWanted' is set, so a
// user who never searches never fetches it.
export function useKnowledgeBaseSearch(query: MaybeRefOrGetter<string>, isWanted: MaybeRefOrGetter<boolean>): KnowledgeBaseSearch {
    const {
        data: searchIndex,
        error,
        isPending,
        refetch
    } = useQuery(() => ({
        queryKey: ['knowledgeBase', 'searchIndex'],
        queryFn: async ({ signal }): Promise<MiniSearch<KnowledgeBaseSearchDocument>> => {
            const response = await fetchKnowledgeBase('/search-index', 'Failed to search the library.', 'useKnowledgeBaseSearch', { signal });
            const index = new MiniSearch<KnowledgeBaseSearchDocument>({ fields: ['title', 'headings', 'text'], idField: 'slug', searchOptions: SEARCH_OPTIONS });
            index.addAll((await response.json()) as KnowledgeBaseSearchDocument[]);
            return markRaw(index); // Kept out of Vue's reactivity, which would wrap every part of the index for nothing.
        },
        enabled: toValue(isWanted),
        staleTime: Infinity
    }));

    const results = computed((): KnowledgeBaseSearchResult[] => (searchIndex.value?.search(toValue(query)) ?? []).map((match) => ({ slug: String(match.id), score: match.score })));

    return { results, error, isPending, refetch };
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The slug of the page a website address points to, so a link in one document can open another in the library. The
// guide's pages are published under 'guide/' and every other section's at its own path, so only 'guide/' is dropped. A
// folder's address stands for its 'index' page. An address off the website has no slug.
export function resolveKnowledgeBaseSlug(url: string): string | undefined {
    if (!url.startsWith(SITE_URL)) return undefined;
    const [sitePath = ''] = url.slice(SITE_URL.length).split(/[#?]/, 1);
    const path = sitePath.replace(/^guide\//, '');
    return path === '' || path.endsWith('/') ? `${path}index` : path;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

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
