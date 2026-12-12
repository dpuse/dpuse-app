// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildKnowledgeBaseSearchIndex } from '~/tests/support/knowledgeBaseSearchIndex';
import { queryClient } from '@/services/queryClient';
import { settle } from '~/tests/support/settle';
import { resolveKnowledgeBaseSlug, useKnowledgeBaseContents, useKnowledgeBaseDocument, useKnowledgeBaseSearch } from '@/features/library/_knowledgeBase';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONTENTS = [
    { id: 'get-started', label: 'Get Started', items: [{ id: 'quick-start', label: 'Quick Start Tutorial', slug: 'getting-started/quick-start', title: 'Quick Start Tutorial' }] }
];

// The website's search index, which has an entry for each section of each page.
const SEARCH_INDEX = buildKnowledgeBaseSearchIndex([
    { id: '/guide/concepts/glossary.html#glossary', title: 'Glossary', titles: [], text: 'Plugin: a module that extends DPUse. Connector: a plugin for one product.' },
    { id: '/guide/concepts/plugins.html#plugins', title: 'Plugins', titles: [], text: 'A plugin extends DPUse. There are four types.' },
    { id: '/guide/concepts/plugins.html#presenter-plugins', title: 'Presenter plugins', titles: ['Plugins'], text: 'A presenter plugin shows data.' },
    {
        id: '/guide/studio/file-encoding.html#choose-an-encoding',
        title: 'Choose an encoding',
        titles: ['How File Encoding Works'],
        text: 'An encoding says how a file’s bytes become characters.'
    }
]);

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Typed as the module calls it, with the address and the body as text, so a test reads them without converting them.
const fetchMock = vi.fn<(url: string, init?: { body?: string; method?: string }) => Promise<Response>>();
const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('_knowledgeBase', () => {
    beforeEach(() => {
        queryClient.clear();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        vi.spyOn(console, 'error').mockReturnValue();
    });

    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('resolveKnowledgeBaseSlug', () => {
        it('reads the slug from the address of a guide page, which is published under the guide', () => {
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/guide/concepts/plugins')).toBe('concepts/plugins');
        });

        it('leaves out a heading or a query after the page', () => {
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/guide/concepts/plugins#types')).toBe('concepts/plugins');
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/guide/concepts/plugins?from=app')).toBe('concepts/plugins');
        });

        it("leaves out the '.html' that ends a page's address in the website's own links and search index", () => {
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/guide/concepts/plugins.html#types')).toBe('concepts/plugins');
        });

        it('reads the address of a folder as its index page', () => {
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/guide/studio/establish-data-views/')).toBe('studio/establish-data-views/index');
        });

        it('reads the slug from the address of a page in another section, which is published at its own path', () => {
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/connectors/')).toBe('connectors/index');
            expect(resolveKnowledgeBaseSlug('https://www.dpuse.app/develop/app-architecture')).toBe('develop/app-architecture');
        });

        it('finds no slug in an address off the website', () => {
            expect(resolveKnowledgeBaseSlug('https://example.com/guide/concepts/plugins')).toBeUndefined();
        });
    });

    describe('useKnowledgeBaseContents', () => {
        it('loads the contents from the API', async () => {
            fetchMock.mockResolvedValue(Response.json(CONTENTS));

            const { data } = await runInComponent(() => useKnowledgeBaseContents());

            expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.dpuse.app/kb/nav');
            expect(data.value).toEqual(CONTENTS);
        });

        it('fails with a message the user can read when the API answers with an error', async () => {
            fetchMock.mockResolvedValue(new Response('Not found', { status: 404 }));

            const { data, error } = await runInComponent(() => useKnowledgeBaseContents());

            expect(data.value).toBeUndefined();
            expect(error.value?.message).toBe('Failed to load the library’s contents.');
        });

        it('fails with the same message when the API cannot be reached', async () => {
            fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

            const { error } = await runInComponent(() => useKnowledgeBaseContents());

            expect(error.value?.message).toBe('Failed to load the library’s contents.');
        });
    });

    describe('useKnowledgeBaseDocument', () => {
        it('loads a page as markdown, and another page when the slug changes', async () => {
            fetchMock.mockImplementation((url) => Promise.resolve(new Response(`Page at ${url}`)));
            const slug = ref('concepts/plugins');

            const { data } = await runInComponent(() => useKnowledgeBaseDocument(slug));
            expect(data.value).toBe('Page at https://api.dpuse.app/kb/doc/concepts/plugins');

            slug.value = 'concepts/glossary';
            await settle();
            expect(data.value).toBe('Page at https://api.dpuse.app/kb/doc/concepts/glossary');
        });
    });

    describe('useKnowledgeBaseSearch', () => {
        beforeEach(() => {
            fetchMock.mockImplementation(() => Promise.resolve(new Response(SEARCH_INDEX)));
        });

        it('fetches nothing until a search is wanted', async () => {
            const isWanted = ref(false);
            const { isPending } = await runInComponent(() => useKnowledgeBaseSearch('plugin', isWanted));

            expect(fetchMock).not.toHaveBeenCalled();

            isWanted.value = true;
            await settle();

            expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.dpuse.app/kb/search-index');
            expect(isPending.value).toBe(false);
        });

        it('returns each page that matches once, with a match in a heading ahead of one in the text', async () => {
            const { results } = await runInComponent(() => useKnowledgeBaseSearch('plugin', true));

            expect(results.value.map((result) => result.slug)).toEqual(['concepts/plugins', 'concepts/glossary']);
        });

        it('searches again as the query changes, without another request', async () => {
            const query = ref('plugin');
            const { results } = await runInComponent(() => useKnowledgeBaseSearch(query, true));

            query.value = 'encoding';

            expect(results.value.map((result) => result.slug)).toEqual(['studio/file-encoding']);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it('matches the start of a word and a word with a letter wrong', async () => {
            const query = ref('enc');
            const { results } = await runInComponent(() => useKnowledgeBaseSearch(query, true));

            expect(results.value.map((result) => result.slug)).toEqual(['studio/file-encoding']);

            query.value = 'encodng';

            expect(results.value.map((result) => result.slug)).toEqual(['studio/file-encoding']);
        });

        it('returns the pages that match any of the words, as the website does', async () => {
            const { results } = await runInComponent(() => useKnowledgeBaseSearch('encoding presenter', true));

            expect(results.value.map((result) => result.slug).toSorted((left, right) => left.localeCompare(right))).toEqual(['concepts/plugins', 'studio/file-encoding']);
        });

        it('returns nothing for an empty query', async () => {
            const { results } = await runInComponent(() => useKnowledgeBaseSearch('', true));

            expect(results.value).toEqual([]);
        });

        it('fails with a message the user can read when the search index cannot be loaded', async () => {
            fetchMock.mockResolvedValue(new Response('Unavailable', { status: 503 }));

            const { error, results } = await runInComponent(() => useKnowledgeBaseSearch('plugin', true));

            expect(results.value).toEqual([]);
            expect(error.value?.message).toBe('Failed to search the library.');
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The hooks need a component to live in, with the app's query client installed as 'main.ts' installs it.
async function runInComponent<T>(useHooks: () => T): Promise<T> {
    let hooks: T | undefined;
    wrappers.push(
        mount(
            defineComponent({
                setup() {
                    hooks = useHooks();
                    return renderNothing;
                }
            }),
            { global: { plugins: [[VueQueryPlugin, { queryClient }]] } }
        )
    );
    await settle();
    return hooks as T;
}

function renderNothing(): null {
    return null;
}
