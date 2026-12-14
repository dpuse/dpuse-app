// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { type Ref, ref } from 'vue';

// ── Local Framework
import { buildKnowledgeBaseSearchIndex } from '~/tests/support/knowledgeBaseSearchIndex';
import { buildMemoryRouter } from '~/tests/support/router';
import LibraryPanel from '@/features/library/LibraryPanel.vue';
import { librarySearchPreviewsAreShown } from '@/features/library/_library';
import { queryClient } from '@/services/queryClient';
import { settle } from '~/tests/support/settle';
import { viewportIsWide } from '@/state/device';
import { libraryPaneIsWide, libraryPaneWidthCanChange, resetAppPanes } from '@/state/appPanes';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// Every media query reads false in tests, so the display's width and its room for a wide library are refs each test
// can set.
vi.mock('@/state/device', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/state/device')>()),
    viewportIsWide: ref(false)
}));

vi.mock('@/state/appPanes', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/state/appPanes')>()),
    libraryPaneWidthCanChange: ref(true)
}));

// The formatter is a tool loaded from the network. The pages in these tests are written as HTML, which passes through.
// A test empties 'markedTool' to stand for a formatter that is still loading.
const formatter = await vi.hoisted(async () => {
    const { shallowRef } = await import('vue');
    return { failure: shallowRef(undefined), markedTool: shallowRef<object | undefined>({}) };
});

vi.mock('@/services/useMarkedTool', () => ({
    renderMarkdown: (text: string): string => text,
    useMarkedTool: (): typeof formatter & { initialise: () => Promise<undefined> } => ({ ...formatter, initialise: (): Promise<undefined> => Promise.resolve(undefined) })
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONTENTS = [
    {
        id: 'guide',
        label: 'Guide',
        items: [
            {
                id: 'get-started',
                label: 'Get Started',
                items: [
                    { id: 'what-is-dpuse', label: 'About DPUse', slug: 'getting-started/what-is-dpuse', title: 'About DPUse' },
                    { id: 'quick-start', label: 'Quick Start Tutorial', slug: 'getting-started/quick-start', title: 'Quick Start Tutorial' }
                ]
            },
            {
                id: 'use-the-studio',
                label: 'Use the Studio',
                items: [
                    {
                        id: 'establish-data-views',
                        label: 'Establish Data Views',
                        items: [{ id: 'index', label: 'Overview', slug: 'studio/establish-data-views/index', title: 'Establish Data Views' }]
                    },
                    { id: 'contextualise-data', label: 'Contextualise Data', items: [] }
                ]
            }
        ]
    },
    {
        id: 'connectors',
        label: 'Connectors',
        items: [{ id: 'introduction', label: 'Introduction', items: [{ id: 'index', label: 'Connectors', slug: 'connectors/index', title: 'Connectors' }] }]
    },
    { id: 'contexts', label: 'Contexts', items: [{ id: 'introduction', label: 'Introduction', items: [] }] }
];

const DOCUMENTS: Record<string, string> = {
    'getting-started/what-is-dpuse':
        '<p>Start with the <a href="https://www.dpuse.app/guide/getting-started/quick-start">Quick Start Tutorial</a> , see the <a href="https://www.dpuse.app/connectors/">connectors</a> or read the <a href="https://www.dpuse.app/blog/">blog</a>.</p>' +
        '<p>See <a href="#manage-plugins">Manage plugins</a>.</p><h2>Use the Studio</h2>' +
        '<h2><img src="https://www.dpuse.app/guide/getting-started/images/option-manage-plugins.svg" alt="Manage Plugins icon"> Manage plugins</h2>' +
        '<p>Plugins extend the workbench.</p><h3>Remove a plugin</h3><p>Select the bin.</p>',
    'getting-started/quick-start':
        '<p>This quick start guides you through establishing your first data view.</p>' +
        '<ul><li><img src="https://www.dpuse.app/guide/getting-started/images/studio-button.svg" alt="Studio button"> <a href="#use-the-studio">Use the Studio</a></li>' +
        '<li><p><img src="https://www.dpuse.app/guide/getting-started/images/assistant-button.svg" alt="Assistant button"> Use the Assistant</p></li></ul>' +
        '<ul><li><img src="https://www.dpuse.app/guide/getting-started/images/studio-button.svg" alt="Studio button"> Use the Studio</li><li>Sign in</li></ul>' +
        '<ul><li><img src="https://www.dpuse.app/guide/studio/establish-data-views/images/format-arrow.svg" alt="Arrow icon"><img src="https://www.dpuse.app/guide/studio/establish-data-views/images/format-arrow-dark.svg" alt="Arrow icon"> Arrow</li></ul>',
    'studio/establish-data-views/index':
        '<p>Establish a data view.</p><p><img src="https://www.dpuse.app/guide/studio/establish-data-views/images/select-item.png" alt="The Select File step">' +
        '<img src="https://www.dpuse.app/guide/studio/establish-data-views/images/select-item-dark.png" alt="The Select File step"></p>',
    'connectors/index': '<p>Connectors read data from where it is kept.</p>'
};

// The website's search index, which the library searches. One page is not in the contents, as a page left out of the
// website's sidebars is.
const SEARCH_INDEX = buildKnowledgeBaseSearchIndex([
    { id: '/guide/studio/establish-data-views/#establish-data-views', title: 'Establish Data Views', titles: [], text: 'Establish a data view.' },
    { id: '/develop/app-architecture.html#data-views', title: 'Data views', titles: ['App Architecture'], text: 'How a data view is stored.' },
    {
        id: '/guide/getting-started/quick-start.html#quick-start-tutorial',
        title: 'Quick Start Tutorial',
        titles: [],
        text: 'This quick start guides you through establishing your first data view.'
    },
    { id: '/connectors/#connectors', title: 'Connectors', titles: [], text: 'Connectors read data from where it is kept.' },
    { id: '/guide/getting-started/what-is-dpuse.html#manage-plugins', title: 'Manage plugins', titles: ['About DPUse'], text: 'Plugins extend the workbench.' },
    // More sections than the list shows, all matching one word.
    ...Array.from({ length: 18 }, (_, index) => ({ id: `/connectors/#zebra-${String(index)}`, title: `Zebra ${String(index)}`, titles: ['Connectors'], text: 'A zebra crossing.' }))
]);

const LOADING_LABEL_DELAY_MS = 200; // Just longer than a page loads before its loading label appears.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Typed as the library calls it, with the address as text, so a test reads it without converting it.
const fetchMock = vi.fn<(url: string) => Promise<Response>>();
const openMock = vi.fn();
const wrappers: VueWrapper[] = [];
const libraryPaneWidthCanChangeMock = libraryPaneWidthCanChange as unknown as Ref<boolean>; // Writable, because the mock replaces it with a plain ref.
const viewportIsWideMock = viewportIsWide as unknown as Ref<boolean>; // Writable, because the mock replaces it with a plain ref.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('LibraryPanel', () => {
    beforeEach(() => {
        queryClient.clear();
        resetAppPanes();
        libraryPaneWidthCanChangeMock.value = true;
        librarySearchPreviewsAreShown.value = false;
        viewportIsWideMock.value = false;
        formatter.markedTool.value = {};
        fetchMock.mockReset();
        fetchMock.mockImplementation(answerRequest);
        openMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        vi.stubGlobal('open', openMock);
        vi.spyOn(console, 'error').mockReturnValue();
    });

    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        document.body.replaceChildren();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('contents', () => {
        it('lists a folder for each section of the website, each with the number of pages inside it', async () => {
            const wrapper = await mountPanel();

            expect(rowTexts(wrapper)).toEqual(['Guide3', 'Connectors1', 'Contexts0']);
        });

        it('opens a section on its groups, each with the number of pages inside it', async () => {
            const wrapper = await mountPanel();

            await selectRow(wrapper, 'Guide');

            expect(rowTexts(wrapper)).toEqual(['Get Started2', 'Use the Studio1']);
        });

        it('opens a group as a folder, holds the place in the URL and lists a page without a count', async () => {
            const wrapper = await mountPanel();

            await selectRow(wrapper, 'Guide');
            await selectRow(wrapper, 'Use the Studio');
            await selectRow(wrapper, 'Establish Data Views');

            expect(rowTexts(wrapper)).toEqual(['Overview']);
            expect(wrapper.vm.$route.query.lPath).toBe('guide/use-the-studio/establish-data-views');
        });

        it('opens on the folder a link names, and on the last folder that still exists when the link is old', async () => {
            const wrapper = await mountPanel('?lPath=guide/use-the-studio/removed-group');

            expect(rowTexts(wrapper)).toEqual(['Establish Data Views1', 'Contextualise Data0']);
        });

        it('shows the trail on every page, with the house alone at the top level', async () => {
            const wrapper = await mountPanel();

            expect(crumbTexts(wrapper)).toEqual(['Library']);

            await selectRow(wrapper, 'Guide');
            await selectRow(wrapper, 'Get Started');

            expect(crumbTexts(wrapper)).toEqual(['Library', 'Guide', 'Get Started']);

            await selectRow(wrapper, 'About DPUse');

            expect(crumbTexts(wrapper)).toEqual(['Library', 'Guide', 'Get Started']);
        });

        it('goes back to an earlier folder from the trail', async () => {
            const wrapper = await mountPanel('?lPath=guide/use-the-studio/establish-data-views');

            await selectCrumb(wrapper, 'Use the Studio');

            expect(wrapper.vm.$route.query.lPath).toBe('guide/use-the-studio');
        });

        it('says so when a folder has nothing in it', async () => {
            const wrapper = await mountPanel('?lPath=guide/use-the-studio/contextualise-data');

            expect(wrapper.text()).toContain('Nothing here yet.');
        });

        it('shows the failure with a way to try again when the contents cannot be loaded', async () => {
            fetchMock.mockResolvedValueOnce(new Response('Unavailable', { status: 503 }));
            const wrapper = await mountPanel('?lPath=guide');

            expect(wrapper.find('[data-region="ErrorNotice"]').text()).toContain('Failed to load the library’s contents.');

            wrapper.getComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
            await settle();

            expect(rowTexts(wrapper)).toEqual(['Get Started2', 'Use the Studio1']);
        });
    });

    describe('documents', () => {
        it('opens a page with its title and its content, names its folders but not the page in the trail and holds it in the URL', async () => {
            const wrapper = await mountPanel('?lPath=guide/use-the-studio/establish-data-views');

            await selectRow(wrapper, 'Overview');

            expect(wrapper.vm.$route.query.lPath).toBe('guide/use-the-studio/establish-data-views/index');

            const document = wrapper.find('[data-region="LibraryDocumentPanel"]');
            expect(document.find('h1').text()).toBe('Establish Data Views');
            expect(document.text()).not.toContain('Use the Studio');
            expect(crumbTexts(wrapper)).toEqual(['Library', 'Guide', 'Use the Studio', 'Establish Data Views']);
            expect(document.text()).toContain('Establish a data view.');
        });

        it('shows a page as loading, after a short wait, until the formatter is ready, so its markdown is never shown unformatted', async () => {
            formatter.markedTool.value = undefined;
            const wrapper = await mountPanel('?lPath=guide/get-started/quick-start');

            const document = wrapper.find('[data-region="LibraryDocumentPanel"]');
            expect(document.find('h1').text()).toBe('Quick Start Tutorial');
            expect(document.find('[role="status"]').exists()).toBe(false);
            expect(document.find('[data-markdown]').exists()).toBe(false);

            await waitForLoadingLabel();

            expect(document.find('[role="status"]').attributes('aria-label')).toBe('Loading…');
            expect(document.find('[data-markdown]').exists()).toBe(false);

            formatter.markedTool.value = {};
            await settle();

            expect(document.find('[role="status"]').exists()).toBe(false);
            expect(document.find('[data-markdown]').text()).toContain('This quick start guides you');
        });

        it('opens on the page a link names, and on its folder when the page is no longer there', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started/quick-start');

            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('Quick Start Tutorial');

            const staleWrapper = await mountPanel('?lPath=guide/get-started/removed-page');

            expect(staleWrapper.find('[data-region="LibraryDocumentPanel"]').exists()).toBe(false);
            expect(rowTexts(staleWrapper)).toEqual(['About DPUse', 'Quick Start Tutorial']);
        });

        it('shows a screenshot at half its width in pixels, by naming it as its own double-density source', async () => {
            const wrapper = await mountPanel('?lPath=guide/use-the-studio/establish-data-views');

            await selectRow(wrapper, 'Overview');

            expect(wrapper.find('.dpuse-prose img').attributes('srcset')).toBe('https://www.dpuse.app/guide/studio/establish-data-views/images/select-item.png 2x');
        });

        it('sets a screenshot and its copy for the dark appearance in one figure, captioned with its description', async () => {
            const wrapper = await mountPanel('?lPath=guide/use-the-studio/establish-data-views');

            await selectRow(wrapper, 'Overview');

            const figure = wrapper.find('.dpuse-prose figure.is-screenshot');
            expect(figure.findAll('img')).toHaveLength(2);
            expect(figure.find('figcaption').text()).toBe('The Select File step');
            expect(figure.find('figcaption').attributes('aria-hidden')).toBe('true'); // A screen reader already reads the description from the image.
            expect(wrapper.find('.dpuse-prose p img').exists()).toBe(false);
        });

        it('marks a list whose every item starts with an icon, so it shows no dots, and leaves a list with a plain item as it is', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started');

            await selectRow(wrapper, 'Quick Start Tutorial');

            // The third list's icon is followed by its copy for the dark appearance, and the two count as one icon.
            expect(wrapper.findAll('.dpuse-prose ul').map((list) => list.classes('is-icon-list'))).toEqual([true, false, true]);
        });

        it('opens another page of the guide in place of the one on screen when its link is selected', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started');
            await selectRow(wrapper, 'About DPUse');

            await wrapper.find('.dpuse-prose a[href$="quick-start"]').trigger('click');
            await settle();

            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('Quick Start Tutorial');
            expect(wrapper.vm.$route.query.lPath).toBe('guide/get-started/quick-start');
            expect(wrapper.text()).toContain('This quick start guides you');
            expect(openMock).not.toHaveBeenCalled();
        });

        it('opens a page of another section in place of the one on screen when its link is selected', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started');
            await selectRow(wrapper, 'About DPUse');

            await wrapper.find('.dpuse-prose a[href$="/connectors/"]').trigger('click');
            await settle();

            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('Connectors');
            expect(crumbTexts(wrapper)).toEqual(['Library', 'Connectors', 'Introduction']);
            expect(openMock).not.toHaveBeenCalled();
        });

        it('opens a link to a page the contents do not list in a new tab, and keeps the document on screen', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started');
            await selectRow(wrapper, 'About DPUse');

            await wrapper.find('.dpuse-prose a[href$="/blog/"]').trigger('click');
            await settle();

            expect(openMock).toHaveBeenCalledWith('https://www.dpuse.app/blog/', '_blank', 'noopener');
            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('About DPUse');
        });

        it('scrolls to a heading on the same page, named by its words without its icon, and moves focus to it', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started');
            await selectRow(wrapper, 'About DPUse');
            const heading = wrapper.findAll<HTMLElement>('.dpuse-prose h2').find((candidate) => candidate.text() === 'Manage plugins');
            if (heading === undefined) throw new Error("No heading reads 'Manage plugins'.");
            const scrollIntoView = vi.fn();
            const focus = vi.fn();
            heading.element.scrollIntoView = scrollIntoView;
            heading.element.focus = focus; // The panel is not attached to the page, so a real focus would not take.

            await wrapper.find('.dpuse-prose a[href="#manage-plugins"]').trigger('click');
            await settle();

            expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
            expect(focus).toHaveBeenCalledWith({ preventScroll: true });
            expect(heading.attributes('tabindex')).toBe('-1');
            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('About DPUse');
            expect(openMock).not.toHaveBeenCalled();
        });

        it('returns to the folder a page is in from the trail', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started/what-is-dpuse');

            await selectCrumb(wrapper, 'Get Started');

            expect(wrapper.find('[data-region="LibraryDocumentPanel"]').exists()).toBe(false);
            expect(wrapper.vm.$route.query.lPath).toBe('guide/get-started');
            expect(rowTexts(wrapper)).toEqual(['About DPUse', 'Quick Start Tutorial']);
        });

        it('shows the failure in place of the content when a page cannot be loaded', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started');
            fetchMock.mockResolvedValueOnce(new Response('Not found', { status: 404 }));

            await selectRow(wrapper, 'About DPUse');

            expect(wrapper.find('[data-region="LibraryDocumentPanel"] [data-region="ErrorNotice"]').text()).toContain('Failed to load the document.');
        });
    });

    describe('search', () => {
        it('lists the sections that match, and leaves out a match on a page the contents do not list', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            expect(resultTexts(wrapper)).toEqual(['#Establish Data Views', '#Quick Start Tutorial', '#Connectors']);
        });

        it("names a section by its page's title and the headings down to its own, and marks the words that matched", async () => {
            const wrapper = await mountPanel('?lQuery=plugins');

            expect(resultTexts(wrapper)).toEqual(['#About DPUseManage plugins']);
            expect(wrapper.findAll('[data-region="LibrarySearchResult"] mark').map((mark) => mark.text())).toEqual(['plugins']);
        });

        it('lists no more sections than the website does', async () => {
            const wrapper = await mountPanel('?lQuery=zebra');

            expect(resultTexts(wrapper)).toHaveLength(16);
        });

        it('names the results in the trail, in place of the folder the index was left on', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started&lQuery=data view');

            expect(crumbTexts(wrapper)).toEqual(['Library', 'Search results']);
        });

        it('opens a match in its own place in the index and ends the search', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await selectResult(wrapper, 'Quick Start Tutorial');

            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('Quick Start Tutorial');
            expect(crumbTexts(wrapper)).toEqual(['Library', 'Guide', 'Get Started']);
            expect(wrapper.vm.$route.query.lPath).toBe('guide/get-started/quick-start');
            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
        });

        it('opens a match at its section, and forgets the section once another folder or page is opened', async () => {
            const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
            const wrapper = await mountPanel('?lQuery=plugins');

            await selectResult(wrapper, 'Manage plugins');

            expect(wrapper.vm.$route.query.lPath).toBe('guide/get-started/what-is-dpuse');
            expect(wrapper.vm.$route.query.lAnchor).toBe('manage-plugins');
            expect(scrollIntoView.mock.contexts.map((heading) => (heading as Element).textContent.trim())).toEqual(['Manage plugins']);

            await wrapper.find('[data-region="TaskTrail"] [data-region="ActionWrapper"]').trigger('click');
            await settle();

            expect(wrapper.vm.$route.query.lAnchor).toBeUndefined();
        });

        it('shows the results in place of an open page, and the page again once the query is cleared', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started/quick-start&lQuery=data view');

            expect(wrapper.find('[data-region="LibraryDocumentPanel"]').exists()).toBe(false);

            await wrapper.find('[data-region="LibrarySearchInput"] input').setValue('');
            await settle();

            expect(wrapper.find('[data-region="LibraryDocumentPanel"] h1').text()).toBe('Quick Start Tutorial');
        });

        it('returns to the top level and ends the search from the house', async () => {
            const wrapper = await mountPanel('?lPath=guide/get-started&lQuery=data view');

            await wrapper.find('[data-region="TaskTrail"] [data-region="ActionWrapper"]').trigger('click');
            await settle();

            expect(wrapper.vm.$route.query.lPath).toBeUndefined();
            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
            expect(rowTexts(wrapper)).toEqual(['Guide3', 'Connectors1', 'Contexts0']);
        });

        it('says so when nothing matches', async () => {
            const wrapper = await mountPanel('?lQuery=nothing');

            expect(wrapper.text()).toContain('No results found.');
        });

        it('puts the best match first as the query is typed, without waiting and without another request', async () => {
            const wrapper = await mountPanel('?lQuery=data');

            expect(resultTexts(wrapper)[0]).toBe('#Establish Data Views');

            await findField(wrapper).setValue('data kept');
            await settle();

            expect(resultTexts(wrapper)[0]).toBe('#Connectors');
            expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/kb/search-index.json'))).toHaveLength(1);
        });

        it('shows the failure, and searches once a retry loads the search index', async () => {
            fetchMock.mockImplementation((url) => (url.endsWith('/kb/search-index.json') ? Promise.resolve(new Response('Unavailable', { status: 503 })) : answerRequest(url)));
            const wrapper = await mountPanel('?lQuery=data view');

            expect(wrapper.find('[data-region="ErrorNotice"]').text()).toContain('Failed to search the library.');

            fetchMock.mockImplementation(answerRequest);
            wrapper.getComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
            await settle();

            expect(resultTexts(wrapper)).toHaveLength(3);
        });
    });

    describe('search keys', () => {
        it('selects the best match until another is chosen, and names it to the field as its current option', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            expect(selectedResultTexts(wrapper)).toEqual(['#Establish Data Views']);
            expect(findField(wrapper).attributes('aria-expanded')).toBe('true');
            expect(findField(wrapper).attributes('aria-controls')).toBe(wrapper.find('[role="listbox"]').attributes('id'));
            expect(findField(wrapper).attributes('aria-activedescendant')).toBe(wrapper.find('[aria-selected="true"]').attributes('id'));
        });

        it('moves the selection with the arrow keys, round either end, and keeps the cursor in the field', async () => {
            const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
            const wrapper = await mountPanel('?lQuery=data view');
            (findField(wrapper).element as HTMLInputElement).focus();

            await pressKey(wrapper, 'ArrowDown');
            expect(selectedResultTexts(wrapper)).toEqual(['#Quick Start Tutorial']);
            expect(scrollIntoView.mock.contexts).toEqual([wrapper.find('[aria-selected="true"]').element]);

            await pressKey(wrapper, 'ArrowUp');
            await pressKey(wrapper, 'ArrowUp');
            expect(selectedResultTexts(wrapper)).toEqual(['#Connectors']);

            await pressKey(wrapper, 'ArrowDown');
            expect(selectedResultTexts(wrapper)).toEqual(['#Establish Data Views']);
            expect(document.activeElement).toBe(findField(wrapper).element);
            expect(findField(wrapper).attributes('aria-activedescendant')).toBe(wrapper.find('[aria-selected="true"]').attributes('id'));
        });

        it('opens the selected result when Enter is pressed', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await pressKey(wrapper, 'ArrowDown');
            await pressKey(wrapper, 'Enter');

            expect(wrapper.vm.$route.query.lPath).toBe('guide/get-started/quick-start');
            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
        });

        it('opens the best match when Enter is pressed before any arrow key', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await pressKey(wrapper, 'Enter');

            expect(wrapper.vm.$route.query.lPath).toBe('guide/use-the-studio/establish-data-views/index');
        });

        it('selects the best match again when the query changes', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await pressKey(wrapper, 'ArrowDown');
            await findField(wrapper).setValue('data views');
            await settle();

            expect(wrapper.findAll('[data-region="LibrarySearchResult"]')[0]?.attributes('aria-selected')).toBe('true');
        });

        it('selects the result the pointer moves over', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await movePointer(wrapper, 2, 10);

            expect(selectedResultTexts(wrapper)).toEqual(['#Connectors']);
        });

        it('keeps the selection of an arrow key when the list scrolls a result under a pointer at rest', async () => {
            const wrapper = await mountPanel('?lQuery=data view');
            await movePointer(wrapper, 0, 10);

            await pressKey(wrapper, 'ArrowDown');
            await pressKey(wrapper, 'ArrowDown');
            await movePointer(wrapper, 0, 10); // As a browser reports once the list has scrolled.

            expect(selectedResultTexts(wrapper)).toEqual(['#Connectors']);
        });

        it('keeps the selection of an arrow key under a pointer that has not moved since the search began', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await pressKey(wrapper, 'ArrowDown');
            await movePointer(wrapper, 2, 10);
            await movePointer(wrapper, 2, 10);

            expect(selectedResultTexts(wrapper)).toEqual(['#Quick Start Tutorial']);
        });

        it('selects with the pointer again once it changes place after an arrow key', async () => {
            const wrapper = await mountPanel('?lQuery=data view');
            await movePointer(wrapper, 0, 10);

            await pressKey(wrapper, 'ArrowDown');
            await movePointer(wrapper, 2, 12);

            expect(selectedResultTexts(wrapper)).toEqual(['#Connectors']);
        });

        it('lists no options, and does nothing on Enter, when nothing matches', async () => {
            const wrapper = await mountPanel('?lQuery=xyzzy');

            await pressKey(wrapper, 'ArrowDown');
            await pressKey(wrapper, 'Enter');

            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
            expect(findField(wrapper).attributes('aria-expanded')).toBe('false');
            expect(findField(wrapper).attributes('aria-activedescendant')).toBeUndefined();
            expect(wrapper.vm.$route.query.lQuery).toBe('xyzzy');
        });
    });

    describe('search previews', () => {
        it('shows no preview until previews are switched on', async () => {
            const wrapper = await mountPanel('?lQuery=plugins');

            expect(findPreviewToggle(wrapper).attributes('aria-pressed')).toBe('false');
            expect(wrapper.find('[data-region="LibrarySearchPreview"]').exists()).toBe(false);
            expect(fetchMock.mock.calls.filter(([url]) => url.includes('/kb/doc/'))).toHaveLength(0);
        });

        it("shows the content of each result's section under it, with the words that matched marked", async () => {
            const wrapper = await mountPanel('?lQuery=plugins');

            await findPreviewToggle(wrapper).trigger('click');
            await settle();

            const preview = wrapper.find('[data-region="LibrarySearchPreview"]');
            expect(findPreviewToggle(wrapper).attributes('aria-pressed')).toBe('true');
            expect(preview.text()).toBe('Plugins extend the workbench.');
            expect(preview.findAll('mark').map((mark) => mark.text())).toEqual(['Plugins']);
        });

        it('remembers that previews are switched on', async () => {
            const wrapper = await mountPanel('?lQuery=plugins');

            await findPreviewToggle(wrapper).trigger('click');
            await settle();

            expect(localStorage.getItem('dpuse-librarySearchPreviewsAreShown')).toBe('true');
        });

        it('returns the cursor to the search field when previews are switched on or off', async () => {
            const wrapper = await mountPanel('?lQuery=plugins');

            await findPreviewToggle(wrapper).trigger('click');
            await settle();

            expect(document.activeElement).toBe(findField(wrapper).element);
        });

        it('shows previews from the start once they are switched on', async () => {
            librarySearchPreviewsAreShown.value = true;
            const wrapper = await mountPanel('?lQuery=plugins');

            expect(wrapper.find('[data-region="LibrarySearchPreview"]').text()).toBe('Plugins extend the workbench.');
        });
    });

    describe('search field', () => {
        it('keeps the search field closed until the search button is selected, then puts the cursor in it', async () => {
            const wrapper = await mountPanel();

            expect(findField(wrapper).exists()).toBe(false);
            expect(findToggle(wrapper).attributes('aria-expanded')).toBe('false');
            expect(findToggle(wrapper).attributes('aria-controls')).toBeUndefined();

            await findToggle(wrapper).trigger('click');
            await settle();

            expect(document.activeElement).toBe(findField(wrapper).element);
            expect(findToggle(wrapper).attributes('aria-expanded')).toBe('true');
            expect(findToggle(wrapper).attributes('aria-pressed')).toBeUndefined();
            expect(
                wrapper
                    .find(`[id="${findToggle(wrapper).attributes('aria-controls') ?? ''}"]`)
                    .find('input')
                    .exists()
            ).toBe(true);
        });

        it("puts the buttons of the trail's row before the search field, so Tab reaches them in the order on screen", async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            const position = findToggle(wrapper).element.compareDocumentPosition(findField(wrapper).element);
            expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        });

        it('closes the search on Escape from a button inside the field', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await findPreviewToggle(wrapper).trigger('keydown', { key: 'Escape' });
            await settle();

            expect(findField(wrapper).exists()).toBe(false);
            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
        });

        it('opens with the field showing when the URL holds a query, without taking the cursor', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            expect((findField(wrapper).element as HTMLInputElement).value).toBe('data view');
            expect(document.activeElement).toBe(document.body);
        });

        it('keeps the field open when the query is cleared, so another can be typed', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await findField(wrapper).setValue('');
            await settle();

            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
            expect(findField(wrapper).exists()).toBe(true);
        });

        it('keeps the clear button in the field, disabled until there is a query to clear', async () => {
            const wrapper = await mountPanel('?lQuery=data view');
            const clearButton = wrapper.find('[data-region="LibrarySearchInput"] button[aria-label="Clear the search"]');

            expect(clearButton.attributes('disabled')).toBeUndefined();

            await clearButton.trigger('click');
            await settle();

            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
            expect(clearButton.attributes('disabled')).toBeDefined();
        });

        it('closes the field, clears the query and returns the cursor to the button on Escape', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await findField(wrapper).trigger('keydown', { key: 'Escape' });
            await settle();

            expect(findField(wrapper).exists()).toBe(false);
            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
            expect(document.activeElement).toBe(findToggle(wrapper).element);
        });

        it('closes the field and clears the query when the search button is selected again', async () => {
            const wrapper = await mountPanel('?lQuery=data view');

            await findToggle(wrapper).trigger('click');
            await settle();

            expect(findField(wrapper).exists()).toBe(false);
            expect(wrapper.vm.$route.query.lQuery).toBeUndefined();
        });
    });

    describe('width button', () => {
        it('switches the pane between narrow and wide on a wide display, and is named for what it does next', async () => {
            viewportIsWideMock.value = true;
            const wrapper = await mountPanel();
            const widthToggle = findWidthToggle(wrapper);

            expect(widthToggle.attributes('aria-label')).toBe('Widen the library');
            expect(widthToggle.attributes('aria-pressed')).toBeUndefined();

            await widthToggle.trigger('click');
            expect(libraryPaneIsWide.value).toBe(true);
            expect(widthToggle.attributes('aria-label')).toBe('Narrow the library');

            await widthToggle.trigger('click');
            expect(libraryPaneIsWide.value).toBe(false);
            expect(widthToggle.attributes('aria-label')).toBe('Widen the library');
        });

        it('stays in place, disabled, when the display has no room for a wider library', async () => {
            viewportIsWideMock.value = true;
            libraryPaneWidthCanChangeMock.value = false;
            const wrapper = await mountPanel();

            expect(findWidthToggle(wrapper).attributes('disabled')).toBeDefined();
        });

        it('is left out on a narrow display, where the library fills the screen', async () => {
            const wrapper = await mountPanel();

            expect(findWidthToggle(wrapper).exists()).toBe(false);
        });
    });

    describe('search shortcut', () => {
        it('opens the field on "/" and keeps the character out of it', async () => {
            const wrapper = await mountPanel();

            const event = await pressSlash(document.body);

            expect(document.activeElement).toBe(findField(wrapper).element);
            expect(event.defaultPrevented).toBe(true);
        });

        it('leaves "/" alone while the user is typing in another field', async () => {
            const wrapper = await mountPanel();
            const otherField = document.createElement('textarea');
            document.body.append(otherField);

            const event = await pressSlash(otherField);

            expect(findField(wrapper).exists()).toBe(false);
            expect(event.defaultPrevented).toBe(false);
        });

        it('leaves "/" alone while a dialog is open or the library is hidden', async () => {
            const wrapper = await mountPanel();
            const dialog = document.createElement('dialog');
            dialog.setAttribute('open', '');
            document.body.append(dialog);

            await pressSlash(document.body);

            expect(findField(wrapper).exists()).toBe(false);

            dialog.remove();
            (wrapper.element.parentElement as HTMLElement).hidden = true;

            await pressSlash(document.body);

            expect(findField(wrapper).exists()).toBe(false);
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Answers as the DPUse website does: the contents, a page by its slug, and the search index.
function answerRequest(url: string): Promise<Response> {
    const path = new URL(url).pathname;
    if (path === '/kb/nav.json') return Promise.resolve(Response.json(CONTENTS));
    if (path === '/kb/search-index.json') return Promise.resolve(new Response(SEARCH_INDEX));
    const slug = path.replace('/kb/doc/', '').replace(/\.md$/, '');
    return Promise.resolve(Object.hasOwn(DOCUMENTS, slug) ? new Response(DOCUMENTS[slug]) : new Response('Not found', { status: 404 }));
}

// Attached to the page, inside an element standing in for the library pane, because focus only moves between elements
// that are in the page.
async function mountPanel(query = ''): Promise<VueWrapper> {
    const pane = document.createElement('div');
    document.body.append(pane);
    const router = await buildMemoryRouter(query);
    const wrapper = mount(LibraryPanel, { attachTo: pane, global: { plugins: [router, [VueQueryPlugin, { queryClient }]] } });
    wrappers.push(wrapper);
    await settle();
    return wrapper;
}

// The rows of the list on screen, without the crumbs of the trail above them or anything in an open document.
function rows(wrapper: VueWrapper): ReturnType<VueWrapper['findAll']> {
    return wrapper.findAll('[data-region="ActionWrapper"]').filter((row) => row.element.closest('[data-region="TaskTrail"], [data-region="LibraryDocumentPanel"]') == null);
}

// The trail's crumbs in order. The house is drawn as an icon and named 'Library'.
function crumbTexts(wrapper: VueWrapper): string[] {
    return wrapper
        .getComponent({ name: 'TaskTrail' })
        .props('items')
        .map((item: { label: string }) => item.label);
}

function findField(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
    return wrapper.find('[data-region="LibrarySearchInput"] input');
}

function findPreviewToggle(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
    return wrapper.find('[data-region="LibrarySearchPreviewToggle"]');
}

function findToggle(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
    return wrapper.find('[data-region="LibrarySearchToggle"]');
}

function findWidthToggle(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
    return wrapper.find('[data-region="LibraryWidthToggle"]');
}

async function pressSlash(target: HTMLElement): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '/' });
    target.dispatchEvent(event);
    await settle();
    return event;
}

// Reports the pointer at a place over the result at 'index', as a browser does: to the result, then up to the panel.
async function movePointer(wrapper: VueWrapper, index: number, clientY: number): Promise<void> {
    await wrapper.findAll('[data-region="LibrarySearchResult"]')[index]?.trigger('pointermove', { clientX: 10, clientY });
}

async function pressKey(wrapper: VueWrapper, key: string): Promise<void> {
    await findField(wrapper).trigger('keydown', { key });
    await settle();
}

// Opens the search result for the section whose own heading reads 'name'.
async function selectResult(wrapper: VueWrapper, name: string): Promise<void> {
    const result = wrapper
        .findAll('[data-region="LibrarySearchResult"]')
        .find((candidate) => candidate.find('[data-region="LibrarySearchResultName"] > span:last-child').text() === name);
    if (result === undefined) throw new Error(`No result reads '${name}'.`);
    await result.trigger('click');
    await settle();
}

function selectedResultTexts(wrapper: VueWrapper): string[] {
    return wrapper.findAll('[data-region="LibrarySearchResult"][aria-selected="true"]').map((result) => result.text());
}

// The search results in order: each section's '#' and headings.
function resultTexts(wrapper: VueWrapper): string[] {
    return wrapper.findAll('[data-region="LibrarySearchResult"]').map((result) => result.text());
}

function rowTexts(wrapper: VueWrapper): string[] {
    return rows(wrapper).map((row) => row.text());
}

async function selectCrumb(wrapper: VueWrapper, text: string): Promise<void> {
    const crumb = wrapper.findAll('[data-region="TaskTrail"] [data-region="ActionWrapper"]').find((candidate) => candidate.text() === text);
    if (crumb === undefined) throw new Error(`No crumb reads '${text}'.`);
    await crumb.trigger('click');
    await settle();
}

async function selectRow(wrapper: VueWrapper, text: string): Promise<void> {
    const row = rows(wrapper).find((candidate) => candidate.text() === text || candidate.text().replace(/\d+$/, '') === text);
    if (row === undefined) throw new Error(`No row reads '${text}'.`);
    await row.trigger('click');
    await settle();
}

async function waitForLoadingLabel(): Promise<void> {
    await new Promise((resolve) => {
        setTimeout(resolve, LOADING_LABEL_DELAY_MS);
    });
    await settle();
}
