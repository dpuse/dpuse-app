// ── External Dependencies & Registrations
import MiniSearch from 'minisearch';
import { computed, type ComputedRef, markRaw, type MaybeRefOrGetter, type Ref, toValue } from 'vue';
import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query';

// ── DPUse Framework
import { AppError, KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS } from '@dpuse/dpuse-shared';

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

interface KnowledgeBaseSearch {
    results: ComputedRef<KnowledgeBaseSearchResult[]>; // Best first. Empty until the search index has loaded.
    error: Ref<Error | null>;
    isPending: Ref<boolean>; // The search index has not loaded yet.
    refetch: () => Promise<unknown>;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const SITE_URL = 'https://www.dpuse.app/';
const KNOWLEDGE_BASE_URL = 'https://api.dpuse.app/kb';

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

// The pages that match a query, best first. The search runs in the browser, over the DPUse website's own search index,
// which is fetched once, so results follow each key without a request and a search finds the same as on the website.
// The index is fetched only once 'isWanted' is set, so a user who never searches never fetches it.
export function useKnowledgeBaseSearch(query: MaybeRefOrGetter<string>, isWanted: MaybeRefOrGetter<boolean>): KnowledgeBaseSearch {
    const {
        data: searchIndex,
        error,
        isPending,
        refetch
    } = useQuery(() => ({
        queryKey: ['knowledgeBase', 'searchIndex'],
        queryFn: async ({ signal }): Promise<MiniSearch> => {
            const response = await fetchKnowledgeBase('/search-index', 'Failed to search the library.', 'useKnowledgeBaseSearch', { signal });
            // VitePress built and saved the index for the website, so it is loaded as saved, with the website's
            // options.
            const index = MiniSearch.loadJSON(await response.text(), KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS);
            return markRaw(index); // Kept out of Vue's reactivity, which would wrap every part of the index for nothing.
        },
        enabled: toValue(isWanted),
        staleTime: Infinity
    }));

    // The index holds an entry for each section of each page, named by the section's address on the website. The
    // library lists pages, so a page appears once, where its best section comes.
    const results = computed((): KnowledgeBaseSearchResult[] => {
        const matches = searchIndex.value?.search(toValue(query)) ?? [];
        const pageResults: KnowledgeBaseSearchResult[] = [];
        const slugs = new Set<string>();
        for (const match of matches) {
            const slug = resolveKnowledgeBaseSlug(new URL(String(match.id), SITE_URL).href);
            if (slug === undefined || slugs.has(slug)) continue;
            slugs.add(slug);
            pageResults.push({ slug, score: match.score });
        }
        return pageResults;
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
