<script setup lang="ts">
// The library pane's content: an index of the knowledge base, browsed by folder, which becomes a flat
// result list while a search is running. There is no mode switch — the query decides, so the two can never disagree
// about which is showing.
//
// The trail stays at the top of the panel on every page, and only the area below it changes: a folder's list, the
// search results, or a page. The trail therefore always says where the user is and leads back. The search button ends
// the trail's row and opens the search field under it, so a search can start from anywhere.

// ── External Dependencies & Registrations
import { onKeyStroke } from '@vueuse/core';
import { ArrowLeftFromLineIcon, ArrowRightToLineIcon, ChevronRightIcon, FileIcon, FolderIcon, SearchIcon } from '@lucide/vue';
import { computed, nextTick, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';

import { t } from '@/state/locale';
import { TEXT } from './LibraryPanel_.json';

// ── Local Framework
import { TOGGLED_CLASSES } from '@/components/ui/action/action';
import { useDelayedPending } from '@/composables/useDelayedPending';
import { useQueryFailure } from '@/services/queryClient';
import { viewportIsWide } from '@/state/device';
import { type KnowledgeBaseEntry, type KnowledgeBaseSearchResult, type KnowledgeBaseTextPart, resolveKnowledgeBaseSlug } from './_knowledgeBase';
import { type LibraryDocument, librarySearchPreviewsAreShown, useLibrary } from '@/features/library/_library';
import { libraryPaneIsWide, libraryPaneWidthCanChange } from '@/state/appPanes';
import { splitKnowledgeBaseMatches, useKnowledgeBaseContents, useKnowledgeBaseSearch } from './_knowledgeBase';
import type { TaskTrailContent, TaskTrailItem } from '@/components/ui/taskTrail';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import HomeIcon from '@/components/icons/HomeIcon.vue';
import IconButton from '@/components/ui/action/IconButton.vue';
import LibraryDocumentPanel from './LibraryDocumentPanel.vue';
import LibrarySearchInput from './LibrarySearchInput.vue';
import LibrarySearchPreview from './LibrarySearchPreview.vue';
import PendingLabel from '@/components/ui/PendingLabel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import TaskTrail from '@/components/ui/TaskTrail.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A section that matches the search, with the page it is on and its headings cut at the words that matched.
interface LibrarySearchResult extends KnowledgeBaseSearchResult {
    document: LibraryDocument;
    headings: KnowledgeBaseTextPart[][]; // One for each of 'titles'.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Drawn as a house in the trail, so the wording survives only as the label a reader hears and the tooltip — 'TaskTrail'
// names the icon by it.
const ROOT_LABEL = 'Library';

const PATH_LABEL_SEPARATOR = ' › '; // Between the folders a document sits in, where they are shown on one line.

const SEARCH_RESULT_LIMIT = 16; // As many as the website's search lists, best first.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { path, anchor, query, searchHasQuery, setPath } = useLibrary();

// ── Search Field
const panelElement = useTemplateRef<HTMLDivElement>('panel');
const searchInput = useTemplateRef<InstanceType<typeof LibrarySearchInput>>('searchInput');
const searchToggle = useTemplateRef<InstanceType<typeof IconButton>>('searchToggle');
const searchIsOpen = ref(false); // Whether the search field shows under the trail. Clearing the query leaves it open, so the user can type another.
const searchRowId = useId(); // Names the search row for the search button, which opens and closes it.

// ── Knowledge Base ─ The contents, a folder for each section of the DPUse website, and the sections of its pages that
// match the search.
const { data: contents, error: contentsError, isPending: contentsArePending, refetch: refetchContents } = useKnowledgeBaseContents();
const {
    results: searchMatches,
    error: searchError,
    isPending: searchIsPending, // Until the search index has loaded, which starts when the search field opens.
    refetch: refetchSearch
} = useKnowledgeBaseSearch(
    () => query.value.trim(),
    () => searchIsOpen.value || searchHasQuery.value
);

// ── Selected Result ─ The result the arrow keys or the pointer chose, with the query it was chosen for, so the choice
// ends when the query changes and the best match is selected again.
const chosenSearchResult = ref<{ id: string; query: string }>();
const pointerPosition = shallowRef<{ x: number; y: number }>(); // Where the pointer was last seen over the panel.
const pointerSelectionIsHeld = ref(false); // Set by an arrow key, until the pointer next changes place.
const searchResultsId = useId(); // Names the list for the search field, and starts each result's own id.
// The key is not 'searchResults', because a production build binds a template ref to a variable of the same name, and
// would add each element to the list of results itself.
const searchResultElements = useTemplateRef<HTMLDivElement[]>('searchResultElement');

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// The pages by slug, each with the section and folders it sits in. A search result and a link in a page both name a
// page by its slug, and neither says where the page is.
const documentsBySlug = computed(() => {
    const documents = new Map<string, LibraryDocument>();
    collectDocuments(contents.value ?? [], [], documents);
    return documents;
});

// The groups open as folders, from the ids in the URL. Derived from the trail rather than held beside it, so a link that
// arrives with a folder in the URL opens on it. The trail is whatever the URL says, so a hand-edited or stale link can
// name a group the contents no longer hold. That group ends the list, so the link opens the last folder that still exists.
const currentGroups = computed((): KnowledgeBaseEntry[] => {
    const groups: KnowledgeBaseEntry[] = [];
    let entries = contents.value ?? [];
    for (const groupId of path.value) {
        const group = entries.find((entry) => entry.id === groupId && entry.slug === undefined);
        if (group === undefined) break;
        groups.push(group);
        entries = group.items ?? [];
    }
    return groups;
});

// The path of the folder on screen, which is the URL's path without any folder that no longer exists or the page open
// inside it.
const currentPath = computed((): string[] => currentGroups.value.map((group) => group.id));

// The entries of the group that is open, or the sections at the top level.
const indexEntries = computed((): KnowledgeBaseEntry[] => currentGroups.value.at(-1)?.items ?? contents.value ?? []);

// The page that is open, which the URL names by the id after its folders'. A page the folder no longer holds is not
// found, so an old link opens the folder instead.
const currentDocument = computed((): LibraryDocument | undefined => {
    const pageId = path.value[currentGroups.value.length];
    const entry = indexEntries.value.find((candidate) => candidate.id === pageId && candidate.slug !== undefined);
    return entry?.slug === undefined ? undefined : documentsBySlug.value.get(entry.slug);
});

const contentsFailure = useQueryFailure(contentsError);
const searchFailure = useQueryFailure(searchError);

// The trail says where the user is and leads back. The house leads to the top level, where it is the only crumb and
// leads nowhere. A search's results sit in no folder, so the trail names them instead and keeps the place the user was
// browsing out of sight until the query is cleared. An open page is not a crumb, because its title is directly below
// the trail, so the trail ends with the page's folder, which leads back to it and is a blue link as the crumbs before
// it are.
const trail = computed((): TaskTrailContent => {
    const isAtTopLevel = currentGroups.value.length === 0 && currentDocument.value === undefined && !searchHasQuery.value;
    const items: TaskTrailItem[] = [{ id: 'root', icon: HomeIcon, isLabelHidden: true, label: ROOT_LABEL, ...(!isAtTopLevel && { select: handleSelectHome }) }];

    if (searchHasQuery.value) {
        items.push({ id: 'search', label: t(TEXT, 'searchResults.label') });
        return { items, label: t(TEXT, 'trail.aria') };
    }

    // Built from 'currentGroups' rather than from the path itself, which is what drops a folder that no longer exists
    // instead of showing it as a step that leads nowhere.
    // The last crumb names the folder on screen, so it leads nowhere. Each crumb before it, and every crumb while a
    // page is open, leads back to its folder.
    for (const [index, group] of currentGroups.value.entries()) {
        const crumbPath = currentPath.value.slice(0, index + 1);
        const isLast = index === currentGroups.value.length - 1 && currentDocument.value === undefined;
        items.push({
            id: crumbPath.join('/'),
            label: group.label,
            ...(!isLast && {
                select: (): void => {
                    setPath(crumbPath);
                }
            })
        });
    }
    return { items, label: t(TEXT, 'trail.aria'), lastItemLeadsBack: true };
});

// A list that arrives quickly never flashes its pending label.
const contentsLabelIsShown = useDelayedPending(contentsArePending);
const searchLabelIsShown = useDelayedPending(searchIsPending);

// The search covers every page of the website, so a match on a page the contents do not list, such as one left out of
// the website's sidebars, is left out.
const searchResults = computed((): LibrarySearchResult[] => {
    const results: LibrarySearchResult[] = [];
    for (const match of searchMatches.value) {
        const document = documentsBySlug.value.get(match.slug);
        if (document === undefined) continue;
        results.push({ ...match, document, headings: match.titles.map((title) => splitKnowledgeBaseMatches(title, match.terms)) });
        if (results.length === SEARCH_RESULT_LIMIT) break;
    }
    return results;
});

const searchResultsAreListed = computed((): boolean => searchHasQuery.value && searchFailure.value == null && !searchIsPending.value && searchResults.value.length > 0);

// The result that Enter opens: the one the user chose, or the best match until they choose one, as on the website.
const selectedSearchResultIndex = computed((): number => {
    const chosen = chosenSearchResult.value;
    const index = chosen?.query === query.value ? searchResults.value.findIndex((result) => result.id === chosen.id) : 0;
    return Math.max(0, index);
});

// The id the search field names as its current option, so a screen reader reads the selected result while the cursor
// stays in the field. None while no results are listed.
const selectedSearchResultElementId = computed((): string | undefined =>
    searchResultsAreListed.value ? constructSearchResultElementId(selectedSearchResultIndex.value) : undefined
);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A link or a reload can arrive with a query in the URL, and its field must show, or the results would have no visible
// cause and no way to change them.
watch(
    searchHasQuery,
    (hasQuery) => {
        if (hasQuery) searchIsOpen.value = true;
    },
    { immediate: true }
);

// '/' opens the search, as it does on GitHub and most documentation sites. Not while the user is typing somewhere, where
// it is a character, while a dialog is open over the app, or while the library is hidden behind another pane.
onKeyStroke('/', (event) => {
    const isModified = event.altKey || event.ctrlKey || event.metaKey;
    const dialogIsOpen = document.querySelector('dialog[open]') !== null;
    const libraryIsHidden = panelElement.value?.closest('[hidden]') != null;
    if (isModified || dialogIsOpen || libraryIsHidden || isEditable(event.target)) return;
    event.preventDefault(); // Keeps the '/' out of the field that is about to take focus.
    void openSearch();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetryContents(): void {
    void refetchContents();
}

function handleRetrySearch(): void {
    void refetchSearch();
}

// A folder opens as the next folder of the trail and a page as its last step, so either is one more id on the path.
function handleOpenEntry(entry: KnowledgeBaseEntry): void {
    setPath([...currentPath.value, entry.id]);
}

// A result opens its page in the page's own place in the index, at the section that matched, and ends the search, so the
// trail shows where the page is.
function handleOpenSearchResult(result: LibrarySearchResult): void {
    setPath(result.document.path, result.anchor);
    query.value = '';
}

function handleOpenSelectedSearchResult(): void {
    const result = searchResults.value.at(selectedSearchResultIndex.value); // None when nothing matches.
    if (result !== undefined) handleOpenSearchResult(result);
}

// Moving the pointer over a result selects it. A browser also reports a pointer move when the list scrolls under a
// pointer that is at rest, which would take the selection straight back from an arrow key that scrolled the list. So
// after an arrow key, the pointer selects again only once it has changed place.
function handlePointSearchResult(result: LibrarySearchResult, event: PointerEvent): void {
    const position = pointerPosition.value;
    const pointerHasMoved = position !== undefined && (event.clientX !== position.x || event.clientY !== position.y);
    if (!pointerHasMoved && pointerSelectionIsHeld.value) return;
    pointerSelectionIsHeld.value = false;
    chosenSearchResult.value = { id: result.id, query: query.value };
}

// Runs after a result's own handler, which compares the pointer with the place recorded here.
function handleMovePointer(event: PointerEvent): void {
    pointerPosition.value = { x: event.clientX, y: event.clientY };
}

// The arrow keys move through the results from the search field and go round at either end, as on the website. The
// selected result is kept in view, because the cursor stays in the field and the list does not scroll by itself. Its
// element is found by id, because Vue does not keep the elements of a list in the order of the results.
async function handleMoveSearchResult(step: -1 | 1): Promise<void> {
    const count = searchResults.value.length;
    const index = (selectedSearchResultIndex.value + step + count) % count;
    const result = searchResults.value.at(index); // None when nothing matches.
    if (result === undefined) return;
    pointerSelectionIsHeld.value = true;
    chosenSearchResult.value = { id: result.id, query: query.value };
    await nextTick();
    const elementId = constructSearchResultElementId(index);
    searchResultElements.value?.find((element) => element.id === elementId)?.scrollIntoView({ block: 'nearest' });
}

// A link to a page the contents list opens that page in place of the one on screen. Any other link leaves the library,
// so it opens in a new tab and the app keeps its place.
function handleFollowLink(url: string): void {
    const slug = resolveKnowledgeBaseSlug(url);
    const document = slug === undefined ? undefined : documentsBySlug.value.get(slug);
    if (document === undefined) window.open(url, '_blank', 'noopener');
    else setPath(document.path);
}

function handleSelectHome(): void {
    setPath([]);
    query.value = '';
}

function handleToggleWidth(): void {
    libraryPaneIsWide.value = !libraryPaneIsWide.value;
}

function handleToggleSearch(): void {
    if (searchIsOpen.value) handleCloseSearch();
    else void openSearch();
}

// Closing ends the search, so the list or page it replaced returns. Focus goes to the button, because the field that
// held it has gone.
function handleCloseSearch(): void {
    searchIsOpen.value = false;
    query.value = '';
    const toggleElement: unknown = searchToggle.value?.$el;
    if (toggleElement instanceof HTMLElement) toggleElement.focus();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The field does not exist until the next render, so the cursor goes into it after that.
async function openSearch(): Promise<void> {
    searchIsOpen.value = true;
    await nextTick();
    searchInput.value?.focus();
}

function constructSearchResultElementId(index: number): string {
    return `${searchResultsId}-${String(index)}`;
}

function isEditable(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && (target.isContentEditable || target.matches('input, select, textarea'));
}

function collectDocuments(entries: KnowledgeBaseEntry[], folders: KnowledgeBaseEntry[], documents: Map<string, LibraryDocument>): void {
    for (const entry of entries) {
        if (entry.slug === undefined) {
            collectDocuments(entry.items ?? [], [...folders, entry], documents);
            continue;
        }
        documents.set(entry.slug, {
            id: entry.slug,
            path: [...folders.map((folder) => folder.id), entry.id],
            section: folders.at(0)?.label ?? '',
            title: entry.title ?? entry.label,
            source: folders
                .slice(1)
                .map((folder) => folder.label)
                .join(PATH_LABEL_SEPARATOR)
        });
    }
}

function countDocuments(entry: KnowledgeBaseEntry): number {
    return entry.slug === undefined ? (entry.items ?? []).reduce((count, item) => count + countDocuments(item), 0) : 1;
}
</script>

<template>
    <div ref="panel" class="flex min-h-0 min-w-0 flex-1 flex-col" data-region="LibraryPanel" @pointermove="handleMovePointer">
        <!-- 'min-w-0' is load-bearing: this is a flex item of its pane, and a flex item's default 'min-width: auto' is
             its content's minimum, not zero. Without it a long row widens the panel rather than scrolling inside it,
             and the pane overflows the split. -->

        <!-- Toolbar ─ The trail and the search button, on every page, outside the scroller, so what is below never
             scrolls under them. 'px-page' matches the margins the scrollers keep on their sides, and 'max-w-prose' the
             column they hold, so the toolbar stays in line with the list or page below it. The line under it is the
             only one in the pane's header, and runs the full width of the pane. Its rows are 34px, with 6px before the
             line, as the rows under the studio's header are. -->
        <div class="relative flex-none border-b border-separator px-page pb-1.5">
            <div class="mx-auto max-w-prose">
                <!-- Trail Row ─ As tall as the house icon's hover fill, because 'TaskTrail' clips what overflows its
                     row. 'contain-inline-size' stops a trail of several folders widening the column to fit every name,
                     so the trail cuts its names short instead. The right padding keeps the trail clear of the buttons
                     that sit over the end of the row: the search button, and on a wide display the width button. -->
                <div class="flex h-8.5 items-center text-sm contain-inline-size" :class="viewportIsWide ? 'pr-20' : 'pr-9'">
                    <TaskTrail class="min-w-0 flex-1" v-bind="trail" />
                </div>
            </div>

            <!-- Width Button ─ Switches the pane between its narrow and wide widths. Only on a wide display, because a
                 narrow one shows the library full screen. Centred under the app's assistant toggle, one toggle and a
                 4px gap in from the search button. Named for what it does next, so it takes no pressed state. Its arrow
                 points the way the pane's left edge will move. -->
            <IconButton
                v-if="viewportIsWide"
                :accessible-label="t(TEXT, libraryPaneIsWide ? 'narrow.aria' : 'widen.aria')"
                class="absolute top-0 right-[calc(var(--safe-right-offset)+2.75rem+3px)]"
                data-region="LibraryWidthToggle"
                :disabled="!libraryPaneWidthCanChange"
                size="sm"
                @click="handleToggleWidth"
            >
                <component :is="libraryPaneIsWide ? ArrowRightToLineIcon : ArrowLeftFromLineIcon" :stroke-width="1.5" />
            </IconButton>

            <!-- Search Button ─ Level with the trail and centred under the app's library toggle, so the two line up
                 as one column of controls. Placed from the pane's right edge by the toggle's own offset, not from the
                 text column, which is narrower than the pane when the pane is wide. The 3px is half the difference
                 between the toggle's 40px and this button's 34px. NOTE: If the toggles move, this needs adjusting.
                 It opens and closes the search row, so it says whether the row is expanded, not whether it is
                 pressed, and takes the look of a pressed toggle from its class. -->
            <IconButton
                ref="searchToggle"
                :accessible-label="t(TEXT, 'search.aria')"
                :aria-controls="searchIsOpen ? searchRowId : undefined"
                :aria-expanded="searchIsOpen"
                class="absolute top-0 right-[calc(var(--safe-right-offset)+3px)]"
                :class="searchIsOpen && TOGGLED_CLASSES"
                data-region="LibrarySearchToggle"
                size="sm"
                @click="handleToggleSearch"
            >
                <SearchIcon :stroke-width="1.5" />
            </IconButton>

            <!-- Search Row ─ Under the trail, which names the results while a search runs, so the field has the
                 column's whole width. The row is 34px, as the trail's row is, and directly under it, so the line
                 under the toolbar is level with the one under the studio's header. It comes after the buttons of
                 the trail's row, so Tab reaches them in the order they are on screen. -->
            <div v-if="searchIsOpen" :id="searchRowId" class="mx-auto flex h-8.5 max-w-prose items-center">
                <LibrarySearchInput
                    ref="searchInput"
                    class="min-w-0 flex-1"
                    :results-are-listed="searchResultsAreListed"
                    :results-element-id="searchResultsId"
                    :selected-result-element-id="selectedSearchResultElementId"
                    @close="handleCloseSearch"
                    @move-result="handleMoveSearchResult"
                    @open-result="handleOpenSelectedSearchResult"
                />
            </div>
        </div>

        <!-- Page ─ Hidden by a search rather than closed, so clearing the query returns the user to the page. Keyed by
             the page, so a link that opens another one starts it at the top. -->
        <LibraryDocumentPanel
            v-if="currentDocument && !searchHasQuery"
            :key="currentDocument.id"
            :anchor
            :slug="currentDocument.id"
            :title="currentDocument.title"
            @follow-link="handleFollowLink"
        />

        <ScrollArea v-else class="flex flex-1 flex-col" scroll-area-padding-bottom="var(--vertical-scroll-bottom-screen-inset)" scroll-area-padding-left="var(--spacing-page)">
            <!-- One column, declared once and on one element, which is also what keeps it one width: 'max-w-prose' is
                 65ch, and 'ch' resolves against the font size of whatever element carries it, so the same class on a
                 'text-sm' row would yield a narrower column than the header's.
                 The column carries no right padding of its own — the scroller reserves the page margin there for its thumb,
                 which mirrors its left padding and leaves the column centred on the pane.
                 A row is a plain list row, as a compact 'ConfigCard' row is in the Studio: no line between rows, and a
                 rounded fill on hover that reaches 8px past the column on both sides, so the row's icon and text stay in
                 line with the trail. -->
            <div class="mx-auto max-w-prose">
                <!-- Search ─ A flat list of the sections that match, as the website's search lists them, whatever
                     folder or page the index was left on. The path is kept rather than cleared, so clearing the query
                     returns the user to where they were browsing. -->
                <div v-if="searchHasQuery">
                    <ErrorNotice v-if="searchFailure" :failures="[searchFailure]" @retry="handleRetrySearch" />

                    <!-- Searching ─ Nothing is shown until the label is due. -->
                    <template v-else-if="searchIsPending">
                        <PendingLabel v-if="searchLabelIsShown" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'searching.text')" />
                    </template>

                    <!-- Results ─ A listbox the search field controls, as the WAI-ARIA combobox pattern has it: the
                         cursor stays in the field, the arrow keys there move the selection and Enter opens it. A result
                         is an option, not a button, because an option may hold nothing that takes focus. -->
                    <div
                        v-else-if="searchResults.length > 0"
                        :id="searchResultsId"
                        :aria-label="t(TEXT, 'searchResults.label')"
                        class="mt-2 flex flex-col gap-y-1.5"
                        role="listbox"
                    >
                        <!-- Result ─ A section, in a box of its own as the website's search draws it, so one result
                             is told from the next. The selected result has the accent colour on its border and its
                             name, and no fill. The whole box opens the section. Moving the pointer over a box selects
                             it, so the list never shows a hovered result beside a selected one. The scroll
                             margin keeps the selected box clear of the edges of the list when the arrow keys bring
                             it into view. The selection shows only on a device with a mouse or trackpad
                             ('any-pointer-fine'), because a touch-only device has no arrow keys to move it and no
                             Enter to open it. An option takes no focus and no keys of its own, because the search field holds
                             the cursor and takes the keys for it. -->
                        <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/interactive-supports-focus -->
                        <div
                            v-for="(result, resultIndex) in searchResults"
                            :id="constructSearchResultElementId(resultIndex)"
                            :key="result.id"
                            ref="searchResultElement"
                            :aria-labelledby="`${constructSearchResultElementId(resultIndex)}-name`"
                            :aria-selected="resultIndex === selectedSearchResultIndex"
                            class="group cursor-pointer scroll-my-2 rounded border-2 border-separator p-3 max-md:p-2"
                            :class="{ 'any-pointer-fine:border-accent': resultIndex === selectedSearchResultIndex }"
                            data-region="LibrarySearchResult"
                            role="option"
                            @click="handleOpenSearchResult(result)"
                            @pointermove="handlePointSearchResult(result, $event)"
                        >
                            <!-- Name ─ The page's title and the headings down to the section's own, which is the
                                 heaviest, so it reads as the result's name. The words that matched are marked. -->
                            <div
                                :id="`${constructSearchResultElementId(resultIndex)}-name`"
                                class="flex flex-wrap items-center gap-1 text-sm leading-tight text-content any-pointer-fine:group-aria-selected:text-accent"
                                data-region="LibrarySearchResultName"
                            >
                                <span aria-hidden="true" class="font-medium text-accent opacity-50">#</span>
                                <template v-for="(heading, headingIndex) in result.headings" :key="headingIndex">
                                    <ChevronRightIcon v-if="headingIndex > 0" aria-hidden="true" class="size-3.5 flex-none opacity-50" :stroke-width="2" />
                                    <span :class="{ 'font-medium': headingIndex === result.headings.length - 1 }">
                                        <template v-for="(part, partIndex) in heading" :key="partIndex">
                                            <mark v-if="part.isMatch">{{ part.text }}</mark>
                                            <template v-else>{{ part.text }}</template>
                                        </template>
                                    </span>
                                </template>
                            </div>

                            <!-- Preview ─ Dimmed until its result is selected, as on the website, so the selected
                                 result's content is the one that reads. Never dimmed on a touch-only device, which
                                 shows no selection. -->
                            <LibrarySearchPreview
                                v-if="librarySearchPreviewsAreShown"
                                class="any-pointer-fine:opacity-50 any-pointer-fine:group-aria-selected:opacity-100"
                                :anchor="result.anchor"
                                :is-opening-section="result.titles.length === 1"
                                :slug="result.slug"
                                :terms="result.terms"
                            />
                        </div>
                    </div>

                    <div v-else class="py-8 text-center text-sm text-muted">{{ t(TEXT, 'noResults.text') }}</div>
                </div>

                <!-- Index ─ Browse by folder. The top level has a folder for each section of the DPUse website, whose
                     groups open as folders inside it. -->
                <div v-else>
                    <ErrorNotice v-if="contentsFailure" :failures="[contentsFailure]" @retry="handleRetryContents" />

                    <!-- Loading ─ Nothing is shown until the label is due. -->
                    <template v-else-if="contentsArePending">
                        <PendingLabel v-if="contentsLabelIsShown" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'loading.text')" />
                    </template>

                    <template v-else>
                        <ActionWrapper
                            v-for="entry in indexEntries"
                            :key="entry.id"
                            class="-mx-2 flex h-8.5 w-[calc(100%+1rem)] items-center gap-x-2 rounded-md px-2 text-left first:mt-2 hover:state-hover-row active:state-press"
                            @click="handleOpenEntry(entry)"
                        >
                            <!-- The icon tells a folder, which opens a list, from a page. -->
                            <component :is="entry.slug === undefined ? FolderIcon : FileIcon" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                            <span class="min-w-0 flex-1 truncate leading-tight text-content">{{ entry.label }}</span>
                            <!-- Only a folder has a count: the pages it holds. -->
                            <span v-if="entry.slug === undefined" class="flex-none text-xs text-muted">{{ countDocuments(entry) }}</span>
                        </ActionWrapper>

                        <div v-if="indexEntries.length === 0" class="py-8 text-center text-sm text-muted">{{ t(TEXT, 'folderEmpty.text') }}</div>
                    </template>
                </div>
            </div>
        </ScrollArea>
    </div>
</template>
