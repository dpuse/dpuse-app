// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { buildKnowledgeBaseSearchIndex } from '~/tests/support/knowledgeBaseSearchIndex';
import { queryClient } from '@/services/queryClient';
import { settle } from '~/tests/support/settle';
import { constructKnowledgeBaseAnchor, renderKnowledgeBaseDocument, resolveKnowledgeBaseSlug, splitKnowledgeBaseMatches } from '@/features/library/_knowledgeBase';
import { useKnowledgeBaseContents, useKnowledgeBaseDocument, useKnowledgeBaseSearch } from '@/features/library/_knowledgeBase';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONTENTS = [
    { id: 'get-started', label: 'Get Started', items: [{ id: 'quick-start', label: 'Quick Start Tutorial', slug: 'getting-started/quick-start', title: 'Quick Start Tutorial' }] }
];

// The website's search index, which has an entry for each section of each page.
const SEARCH_INDEX = buildKnowledgeBaseSearchIndex([
    { id: '/blog/local-first.html#local-first-data', title: 'Local First &amp; Data', titles: [], text: 'Your files stay on your computer.' },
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

    describe('constructKnowledgeBaseAnchor', () => {
        it('gives a heading the anchor the website gives it', () => {
            expect(constructKnowledgeBaseAnchor('Choose an encoding')).toBe('choose-an-encoding');
            expect(constructKnowledgeBaseAnchor('What’s new: files & folders?')).toBe('what-s-new-files-folders');
            expect(constructKnowledgeBaseAnchor('Café')).toBe('cafe');
            expect(constructKnowledgeBaseAnchor('3 steps')).toBe('_3-steps');
        });
    });

    describe('splitKnowledgeBaseMatches', () => {
        it('cuts a text at each matched word, whatever its case', () => {
            expect(splitKnowledgeBaseMatches('Encoding a file sets its encoding.', ['encoding'])).toEqual([
                { text: 'Encoding', isMatch: true },
                { text: ' a file sets its ', isMatch: false },
                { text: 'encoding', isMatch: true },
                { text: '.', isMatch: false }
            ]);
        });

        it('marks a word whole where a shorter matched word starts it', () => {
            expect(splitKnowledgeBaseMatches('plugins', ['plugin', 'plugins'])).toEqual([{ text: 'plugins', isMatch: true }]);
        });

        it('reads a matched word as text, not as a pattern', () => {
            expect(splitKnowledgeBaseMatches('a.b and axb', ['a.b'])).toEqual([
                { text: 'a.b', isMatch: true },
                { text: ' and axb', isMatch: false }
            ]);
        });

        it('leaves a text whole when no word matched', () => {
            expect(splitKnowledgeBaseMatches('Glossary', [])).toEqual([{ text: 'Glossary', isMatch: false }]);
            expect(splitKnowledgeBaseMatches('Glossary', ['plugin'])).toEqual([{ text: 'Glossary', isMatch: false }]);
        });
    });

    describe('renderKnowledgeBaseDocument', () => {
        it('names a screenshot as its own double-density source, so it shows at half its width in pixels', () => {
            expect(renderKnowledgeBaseDocument('<img src="https://www.dpuse.app/guide/images/step.png" alt="A step">')).toContain(
                '<img src="https://www.dpuse.app/guide/images/step.png" srcset="https://www.dpuse.app/guide/images/step.png 2x"'
            );
        });

        it('leaves an icon, which is an SVG, as it is', () => {
            expect(renderKnowledgeBaseDocument('<img src="https://www.dpuse.app/guide/images/icon.svg" alt="An icon">')).not.toContain('srcset');
        });
    });

    describe('useKnowledgeBaseContents', () => {
        it('loads the contents from the API', async () => {
            fetchMock.mockResolvedValue(Response.json(CONTENTS));

            const { data } = await runInComponent(() => useKnowledgeBaseContents());

            expect(fetchMock.mock.calls[0]?.[0]).toBe('https://www.dpuse.app/kb/nav.json');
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
            expect(data.value).toBe('Page at https://www.dpuse.app/kb/doc/concepts/plugins.md');

            slug.value = 'concepts/glossary';
            await settle();
            expect(data.value).toBe('Page at https://www.dpuse.app/kb/doc/concepts/glossary.md');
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

            expect(fetchMock.mock.calls[0]?.[0]).toBe('https://www.dpuse.app/kb/search-index.json');
            expect(isPending.value).toBe(false);
        });

        it('returns each section that matches, as the website lists them, with a match in a heading ahead of one in the text', async () => {
            const { results } = await runInComponent(() => useKnowledgeBaseSearch('plugin', true));

            expect(results.value.map((result) => result.id)).toEqual([
                '/guide/concepts/plugins.html#presenter-plugins',
                '/guide/concepts/plugins.html#plugins',
                '/guide/concepts/glossary.html#glossary'
            ]);
        });

        it('gives a section its page, its anchor, the headings down to its own and the words that matched', async () => {
            const { results } = await runInComponent(() => useKnowledgeBaseSearch('encodng', true));

            expect(results.value).toEqual([
                {
                    id: '/guide/studio/file-encoding.html#choose-an-encoding',
                    slug: 'studio/file-encoding',
                    anchor: 'choose-an-encoding',
                    titles: ['How File Encoding Works', 'Choose an encoding'],
                    terms: ['encoding'],
                    score: expect.any(Number) as number
                }
            ]);
        });

        it('reads a heading the index stores as HTML as the text it shows', async () => {
            const { results } = await runInComponent(() => useKnowledgeBaseSearch('local', true));

            expect(results.value.map((result) => result.titles)).toEqual([['Local First & Data']]);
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

        it('returns the sections that match any of the words, as the website does', async () => {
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
