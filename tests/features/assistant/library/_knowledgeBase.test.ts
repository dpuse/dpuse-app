// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import { queryClient } from '@/services/queryClient';
import { settle } from '~/tests/support/settle';
import { resolveKnowledgeBaseSlug, useKnowledgeBaseContents, useKnowledgeBaseDocument, useKnowledgeBaseSearch } from '@/features/assistant/library/_knowledgeBase';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONTENTS = [
    { id: 'get-started', label: 'Get Started', items: [{ id: 'quick-start', label: 'Quick Start Tutorial', slug: 'getting-started/quick-start', title: 'Quick Start Tutorial' }] }
];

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
        it('searches for nothing while the query is empty', async () => {
            await runInComponent(() => useKnowledgeBaseSearch(''));

            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('posts the query and returns the pages that match', async () => {
            const results = [{ slug: 'concepts/plugins', title: 'Plugins', section: 'Concepts', score: 0.9, text: 'A plugin extends DPUse.' }];
            fetchMock.mockResolvedValue(Response.json({ results }));

            const { data } = await runInComponent(() => useKnowledgeBaseSearch('plugin'));

            const [url, init] = fetchMock.mock.calls[0] ?? [];
            expect(url).toBe('https://api.dpuse.app/kb/search');
            expect(init?.method).toBe('POST');
            expect(JSON.parse(init?.body ?? '')).toEqual({ query: 'plugin', maxResults: 20 });
            expect(data.value).toEqual(results);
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
