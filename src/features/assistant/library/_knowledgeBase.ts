// ── External Dependencies & Registrations
import { type MaybeRefOrGetter, toValue } from 'vue';
import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One entry in the knowledge base's contents: a page of the guide, which has a slug and a title, or a group of entries,
// which has items. The contents follow the guide's sidebar on the DPUse website.
export interface KnowledgeBaseEntry {
    id: string; // Unique among the entries of one group.
    label: string;
    slug?: string;
    title?: string;
    items?: KnowledgeBaseEntry[];
}

export interface KnowledgeBaseSearchResult {
    slug: string;
    title: string;
    section: string;
    score: number;
    text: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const GUIDE_URL = 'https://www.dpuse.app/guide/';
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

// The pages that match a query, best first. Nothing is searched for while the query is empty.
export function useKnowledgeBaseSearch(query: MaybeRefOrGetter<string>): UseQueryReturnType<KnowledgeBaseSearchResult[], Error> {
    return useQuery(() => ({
        queryKey: ['knowledgeBase', 'search', toValue(query)],
        queryFn: async ({ signal }): Promise<KnowledgeBaseSearchResult[]> => {
            const response = await fetchKnowledgeBase('/search', 'Failed to search the library.', 'useKnowledgeBaseSearch', {
                body: JSON.stringify({ query: toValue(query), maxResults: 20 }),
                headers: { 'Content-Type': 'application/json' },
                method: 'POST',
                signal
            });
            const { results } = (await response.json()) as { results: KnowledgeBaseSearchResult[] };
            return results;
        },
        enabled: toValue(query).length > 0,
        staleTime: Infinity
    }));
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The slug of the guide page a website address points to, so a link in one document can open another in the library.
// A folder's address stands for its 'index' page. Any other address has no slug.
export function resolveKnowledgeBaseSlug(url: string): string | undefined {
    if (!url.startsWith(GUIDE_URL)) return undefined;
    const [path = ''] = url.slice(GUIDE_URL.length).split(/[#?]/, 1);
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
