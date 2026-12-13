// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import LibrarySearchPreview from '@/features/library/LibrarySearchPreview.vue';
import { queryClient } from '@/services/queryClient';
import { settle } from '~/tests/support/settle';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// The formatter is a tool loaded from the network. The pages in these tests are written as HTML, which passes through.
// A test empties 'markedTool' to stand for a formatter that is still loading, or sets 'failure' for one that failed.
const formatter = await vi.hoisted(async () => {
    const { shallowRef } = await import('vue');
    return { failure: shallowRef<Error | undefined>(undefined), initialise: vi.fn<() => Promise<undefined>>(), markedTool: shallowRef<object | undefined>({}) };
});

vi.mock('@/services/useMarkedTool', () => ({
    renderMarkdown: (text: string): string => text,
    useMarkedTool: (): typeof formatter => formatter
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// A page as the DPUse website serves it: without its title, so the content under the title comes first.
const PAGE =
    '<p>File encoding says how text is stored.</p><ul><li>Most files are UTF-8.</li></ul>' +
    '<h2>Choose an encoding</h2><p>Select an <a href="https://www.dpuse.app/encoding">encoding</a> from the list.</p><p>The preview updates.</p>' +
    '<h3>Compare encodings</h3><p>Compare two encodings side by side.</p>' +
    '<h2>Fix a preview</h2>' +
    '<h2>Read more</h2><p>See the glossary.</p>';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Typed as the library calls it, with the address as text, so a test reads it without converting it.
const fetchMock = vi.fn<(url: string) => Promise<Response>>();
const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('LibrarySearchPreview', () => {
    beforeEach(() => {
        queryClient.clear();
        formatter.failure.value = undefined;
        formatter.markedTool.value = {};
        formatter.initialise.mockReset();
        formatter.initialise.mockResolvedValue(undefined);
        fetchMock.mockReset();
        fetchMock.mockImplementation(() => Promise.resolve(new Response(PAGE)));
        vi.stubGlobal('fetch', fetchMock);
        vi.spyOn(console, 'error').mockReturnValue();
    });

    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('section', () => {
        it("fetches the section's page by its slug", async () => {
            await mountPreview({ anchor: 'choose-an-encoding' });

            expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/kb/doc/guide/file-encoding.md']);
        });

        it('shows the content from the heading to the next heading of any level, without the heading', async () => {
            const wrapper = await mountPreview({ anchor: 'choose-an-encoding' });

            expect(
                findPreview(wrapper)
                    .findAll('p')
                    .map((paragraph) => paragraph.text())
            ).toEqual(['Select an encoding from the list.', 'The preview updates.']);
            expect(findPreview(wrapper).find('h2, h3').exists()).toBe(false);
        });

        it('shows a sub-section on its own', async () => {
            const wrapper = await mountPreview({ anchor: 'compare-encodings' });

            expect(findPreview(wrapper).text()).toBe('Compare two encodings side by side.');
        });

        it("shows the content before the first heading for the section under the page's title", async () => {
            const wrapper = await mountPreview({ anchor: 'how-file-encoding-works', isOpeningSection: true });

            expect(findPreview(wrapper).text()).toBe('File encoding says how text is stored.Most files are UTF-8.');
        });

        it('shows nothing for a section with no content under its heading', async () => {
            const wrapper = await mountPreview({ anchor: 'fix-a-preview' });

            expect(findPreview(wrapper).exists()).toBe(false);
        });

        it('shows nothing for a section the page does not have', async () => {
            const wrapper = await mountPreview({ anchor: 'not-on-the-page' });

            expect(findPreview(wrapper).exists()).toBe(false);
        });
    });

    describe('matched words', () => {
        it('marks each matched word, whatever its case', async () => {
            const wrapper = await mountPreview({ anchor: 'compare-encodings', terms: ['compare', 'encodings'] });

            expect(
                findPreview(wrapper)
                    .findAll('mark')
                    .map((mark) => mark.text())
            ).toEqual(['Compare', 'encodings']);
        });

        it("marks a word inside a link's text and leaves the link's address alone", async () => {
            const wrapper = await mountPreview({ anchor: 'choose-an-encoding', terms: ['encoding'] });

            expect(findPreview(wrapper).find('a').html()).toBe('<a href="https://www.dpuse.app/encoding"><mark>encoding</mark></a>');
        });

        it('marks nothing when no word of the section matched', async () => {
            const wrapper = await mountPreview({ anchor: 'read-more', terms: ['encoding'] });

            expect(findPreview(wrapper).text()).toBe('See the glossary.');
            expect(findPreview(wrapper).find('mark').exists()).toBe(false);
        });
    });

    describe('links', () => {
        it('takes the links in the preview out of reach, because the whole result opens the section', async () => {
            const wrapper = await mountPreview({ anchor: 'choose-an-encoding' });

            expect(findPreview(wrapper).attributes('inert')).toBeDefined();
        });
    });

    describe('loading and failure', () => {
        it('starts loading the formatter when nothing has loaded it yet', async () => {
            formatter.markedTool.value = undefined;
            await mountPreview({ anchor: 'read-more' });

            expect(formatter.initialise).toHaveBeenCalledTimes(1);
        });

        it('leaves a loaded formatter, and one that failed to load, as they are', async () => {
            await mountPreview({ anchor: 'read-more' });
            formatter.markedTool.value = undefined;
            formatter.failure.value = new Error('Failed to load the formatter.');
            await mountPreview({ anchor: 'read-more' });

            expect(formatter.initialise).not.toHaveBeenCalled();
        });

        it('shows nothing while the formatter is loading, then the section once it has loaded', async () => {
            formatter.markedTool.value = undefined;
            const wrapper = await mountPreview({ anchor: 'read-more' });

            expect(findPreview(wrapper).exists()).toBe(false);

            formatter.markedTool.value = {};
            await settle();

            expect(findPreview(wrapper).text()).toBe('See the glossary.');
        });

        it('says the preview is unavailable when the page fails to load', async () => {
            fetchMock.mockImplementation(() => Promise.resolve(new Response('Not found', { status: 404 })));
            const wrapper = await mountPreview({ anchor: 'read-more' });

            expect(findPreview(wrapper).text()).toBe('Preview unavailable.');
        });

        it('says the preview is unavailable when the formatter fails to load', async () => {
            formatter.failure.value = new Error('Failed to load the formatter.');
            const wrapper = await mountPreview({ anchor: 'read-more' });

            expect(findPreview(wrapper).text()).toBe('Preview unavailable.');
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function findPreview(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
    return wrapper.find('[data-region="LibrarySearchPreview"]');
}

async function mountPreview(overrides: { anchor: string; isOpeningSection?: boolean; terms?: string[] }): Promise<VueWrapper> {
    const wrapper = mount(LibrarySearchPreview, {
        global: { plugins: [[VueQueryPlugin, { queryClient }]] },
        props: { isOpeningSection: false, slug: 'guide/file-encoding', terms: [], ...overrides }
    });
    wrappers.push(wrapper);
    await settle();
    return wrapper;
}
