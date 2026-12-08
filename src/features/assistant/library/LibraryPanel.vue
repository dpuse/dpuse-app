<script setup lang="ts">
// The library half of the assistant split: a breadcrumb-navigated index of what the workspace knows, which becomes a
// flat result list while a search is running. There is no mode switch — the query decides, so the two can never
// disagree about which is showing.
//
// The field is pinned to the top of the pane and the list scrolls up behind it, the mirror of the chat composer pinned
// to the bottom of its thread. The trail is part of the page and scrolls with it. Each is shown where it is the thing
// being used: the field at the top level, where starting a search is what the pane is for, and the trail wherever there
// is a position in the index to describe. Opening a folder is a commitment to browsing, so it takes the field away and
// leaves the trail as the way back to it.

// ── External Dependencies & Registrations
import { refDebounced } from '@vueuse/core';
import { computed, shallowRef } from 'vue';

import { t } from '@/state/locale';
import { TEXT } from './LibraryPanel_.json';

// ── Local Framework
import { useQueryFailure } from '@/services/queryClient';
import { type KnowledgeBaseEntry, resolveKnowledgeBaseSlug, useKnowledgeBaseContents, useKnowledgeBaseSearch } from './_knowledgeBase';
import { type LibraryDocument, type LibraryDocumentType, libraryDocumentTypeLabels, useAssistantLibrary } from '@/features/assistant/_assistantLibrary';
import type { TaskTrailContent, TaskTrailItem } from '@/components/ui/taskTrail';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import HomeIcon from '@/components/icons/HomeIcon.vue';
import LibraryDocumentPanel from './LibraryDocumentPanel.vue';
import LibrarySearchInput from './LibrarySearchInput.vue';
import PendingLabel from '@/features/assistant/_components/PendingLabel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import Tag from '@/components/ui/Tag.vue';
import TaskTrail from '@/components/ui/TaskTrail.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The index's folders, one per document type.
interface DocumentFolderConfig {
    id: LibraryDocumentType;
    label: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DOCUMENT_FOLDERS: DocumentFolderConfig[] = [
    { id: 'connector', label: 'Connectors' },
    { id: 'dataView', label: 'Data views' },
    { id: 'context', label: 'Context' },
    { id: 'document', label: 'Documents' }
];

const DOCUMENT_TYPE_COLORS: Record<LibraryDocumentType, 'danger' | 'success' | 'warning' | undefined> = {
    connector: undefined,
    dataView: 'success',
    context: 'warning',
    document: undefined
};

// Drawn as a house in the trail, so the wording survives only as the label a reader hears and the tooltip — 'TaskTrail'
// names the icon by it.
const ROOT_LABEL = 'Library';

const PATH_LABEL_SEPARATOR = ' › '; // Between the folders a document sits in, where they are shown on one line.

// How long the search waits after the last key, so a search runs for what the user typed rather than for each letter.
const SEARCH_DELAY_MS = 300;

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { path, query, searchHasQuery, setPath } = useAssistantLibrary();

// ── Knowledge Base ─ The guide's contents, which fill the Documents folder, and the pages that match the search.
const { data: contents, error: contentsError, isPending: contentsArePending, refetch: refetchContents } = useKnowledgeBaseContents();
const debouncedQuery = refDebounced(query, SEARCH_DELAY_MS);
const { data: searchMatches, error: searchError, isFetching: searchIsFetching, refetch: refetchSearch } = useKnowledgeBaseSearch(() => debouncedQuery.value.trim());

// The document a row opened, or nothing. Held here rather than by the layout because the panel that shows it covers
// this pane alone.
const activeDocument = shallowRef<LibraryDocument | undefined>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Derived from the trail rather than held beside it, so a link that arrives with a folder in the URL opens on it.
// Checked by membership rather than by indexing: the trail is whatever the URL says, so a hand-edited or stale link can
// name a folder that no longer exists, and that has to fall back to the top level rather than an empty one.
const activeTypeId = computed<LibraryDocumentType | undefined>(() => {
    const [typeId] = path.value;
    return Object.hasOwn(libraryDocumentTypeLabels.value, typeId) ? (typeId as LibraryDocumentType) : undefined;
});

// The guide's pages by slug, each with the folders it sits in. A search result and a link in a document both name a
// page by its slug, and neither says where the page is.
const documentsBySlug = computed(() => {
    const documents = new Map<string, LibraryDocument>();
    collectDocuments(contents.value ?? [], [], documents);
    return documents;
});

// The guide's groups that are open as folders below Documents, from the ids in the URL after the folder's own. A group
// the contents no longer hold ends the list, so an old link opens the last folder that still exists.
const currentGroups = computed((): KnowledgeBaseEntry[] => {
    const groups: KnowledgeBaseEntry[] = [];
    if (activeTypeId.value !== 'document') return groups;
    const [, ...groupIds] = path.value;
    let entries = contents.value ?? [];
    for (const groupId of groupIds) {
        const group = entries.find((entry) => entry.id === groupId && entry.slug === undefined);
        if (group === undefined) break;
        groups.push(group);
        entries = group.items ?? [];
    }
    return groups;
});

// The path of the folder on screen, which is the URL's path without any folder that no longer exists.
const currentPath = computed((): string[] => (activeTypeId.value ? [activeTypeId.value, ...currentGroups.value.map((group) => group.id)] : []));

const contentsFailure = useQueryFailure(contentsError);
const searchFailure = useQueryFailure(searchError);

const trail = computed((): TaskTrailContent => {
    const items: TaskTrailItem[] = [
        {
            id: 'root',
            icon: HomeIcon,
            isLabelHidden: true,
            label: ROOT_LABEL,
            select: (): void => {
                handleSelectBreadcrumb(0);
            }
        }
    ];

    // Built from 'activeTypeId' rather than from the path itself, which is what drops a folder that no longer exists
    // instead of showing it as a step that leads nowhere.
    // The last crumb names the folder on screen, so it leads nowhere. Each crumb before it leads back to its folder.
    if (activeTypeId.value) {
        const labels = [libraryDocumentTypeLabels.value[activeTypeId.value], ...currentGroups.value.map((group) => group.label)];
        for (const [index, label] of labels.entries()) {
            const crumbPath = currentPath.value.slice(0, index + 1);
            const isLast = index === labels.length - 1;
            items.push({
                id: crumbPath.join('/'),
                label,
                ...(!isLast && {
                    select: (): void => {
                        setPath(crumbPath);
                    }
                })
            });
        }
    }

    return { items, label: t(TEXT, 'trail.aria') };
});

// Only once a folder is open. At the top level the trail would be a lone home step naming the pane the user is already
// looking at, and the field above it already says what this is — so it earns its place only when there is somewhere to
// go back from. It gives way to a search for the same reason it always did: results are a flat list, and a flat list
// has no position in the index for a trail to describe.
const breadcrumbsAreVisible = computed(() => activeTypeId.value !== undefined && !searchHasQuery.value);

// Inside Documents the list is the guide's contents, or the entries of the group that is open. The other folders have
// nothing to list yet.
const indexEntries = computed((): KnowledgeBaseEntry[] => {
    return activeTypeId.value === 'document' ? (currentGroups.value.at(-1)?.items ?? contents.value ?? []) : [];
});

const indexFolders = computed(() => DOCUMENT_FOLDERS.map((folder) => ({ ...folder, count: folder.id === 'document' ? documentsBySlug.value.size : 0 })));

// Shown at the top level and nowhere else, which makes it and the trail exact complements: the field is the top
// level's control, the trail is every level below it, and neither appears where the other does. It stays through a
// search, because while one is running this is the only way to read, edit or clear the query.
const searchFieldIsVisible = computed(() => activeTypeId.value === undefined);

// A search waits for the user to stop typing, so it is also pending while the query on screen is ahead of the one
// searched for.
const searchIsPending = computed(() => searchIsFetching.value || query.value.trim() !== debouncedQuery.value.trim());

// The search covers every page of the knowledge base, so a match the contents do not list, such as a page for
// developers, is left out.
const searchResults = computed((): LibraryDocument[] => (searchMatches.value ?? []).flatMap((match) => documentsBySlug.value.get(match.slug) ?? []));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleCloseDocument(): void {
    activeDocument.value = undefined;
}

function handleRetryContents(): void {
    void refetchContents();
}

function handleRetrySearch(): void {
    void refetchSearch();
}

function handleOpenDocument(document: LibraryDocument): void {
    activeDocument.value = document;
}

function handleOpenEntry(entry: KnowledgeBaseEntry): void {
    if (entry.slug === undefined) setPath([...currentPath.value, entry.id]);
    else activeDocument.value = documentsBySlug.value.get(entry.slug);
}

// A link to a page the contents list opens that page in place of the document on screen. Any other link leaves the
// library, so it opens in a new tab and the app keeps its place.
function handleFollowLink(url: string): void {
    const slug = resolveKnowledgeBaseSlug(url);
    const document = slug === undefined ? undefined : documentsBySlug.value.get(slug);
    if (document === undefined) window.open(url, '_blank', 'noopener');
    else activeDocument.value = document;
}

function handleOpenFolder(typeId: LibraryDocumentType): void {
    setPath([typeId]);
}

function handleSelectBreadcrumb(index: number): void {
    setPath(path.value.slice(0, index)); // The root is index 0 and names no folder, so slicing to it empties the trail.
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function collectDocuments(entries: KnowledgeBaseEntry[], folderLabels: string[], documents: Map<string, LibraryDocument>): void {
    for (const entry of entries) {
        if (entry.slug === undefined) collectDocuments(entry.items ?? [], [...folderLabels, entry.label], documents);
        else documents.set(entry.slug, { id: entry.slug, type: 'document', title: entry.title ?? entry.label, source: folderLabels.join(PATH_LABEL_SEPARATOR) });
    }
}

function countDocuments(entry: KnowledgeBaseEntry): number {
    return entry.slug === undefined ? (entry.items ?? []).reduce((count, item) => count + countDocuments(item), 0) : 1;
}
</script>

<template>
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col" data-region="LibraryPanel">
        <!-- 'min-w-0' is load-bearing: this is a flex item of its pane, and a flex item's default 'min-width: auto' is
             its content's minimum, not zero. Without it a long row widens the panel rather than scrolling inside it,
             and the pane overflows the split. -->

        <!-- One scroller for the whole pane. The trail scrolls with the list it describes; the field sticks to the top
             and the list scrolls up behind it. -->
        <ScrollArea class="flex flex-1 flex-col" scroll-area-padding-left="var(--spacing-page)" scroll-area-padding-top="16px">
            <!-- Sticky rather than floated over the pane, so it takes its own space and nothing has to measure it. -->
            <template v-if="searchFieldIsVisible" #header>
                <!-- 'px-page' matches the margins the scroller keeps on the list's sides, so the field stays centred over
                     the list. -->
                <div class="sticky top-4 z-20 mb-4 px-page">
                    <div class="mx-auto max-w-prose">
                        <LibrarySearchInput />
                    </div>
                </div>
            </template>

            <!-- Trail and list are one column, declared once and on one element, which is also what keeps it one
                 width: 'max-w-prose' is 65ch, and 'ch' resolves against the font size of whatever element carries it,
                 so the same class on a 'text-sm' row would yield a narrower column than on the trail above it.
                 The sticky field repeats the same class on a wrapper of its own, at the same font size.
                 The rows carry no right padding of their own — the scroller reserves the page margin there for its thumb,
                 which mirrors its left padding and leaves the column centred on the pane. The left margin is inside the scroller, not
                 outside it, so the trail's hover fill can reach past the column's edge without being clipped. -->
            <div class="mx-auto max-w-prose">
                <!-- The way back to the top level once a folder has taken the field away, which is the whole of its
                     job here — hence its absence at the top level, where there is nothing to go back to. -->
                <!-- Trail Row ─ As tall as the house icon's hover fill, because 'TaskTrail' clips what overflows its row.
                     'contain-inline-size' stops a trail of several folders widening the column to fit every name: the
                     scroller grows to its content's narrowest width, and the trail's would push the rows past the
                     pane's edge instead of letting the trail cut its names short. -->
                <div v-if="breadcrumbsAreVisible" class="mb-3 flex h-8.5 items-center text-xs contain-inline-size">
                    <TaskTrail class="min-w-0 flex-1" v-bind="trail" />
                </div>

                <!-- Search ─ A flat list of what matches, whatever folder the index was left on. The trail is kept
                     rather than cleared, so clearing the query returns the user to where they were browsing. -->
                <div v-if="searchHasQuery">
                    <ErrorNotice v-if="searchFailure" :failures="[searchFailure]" @retry="handleRetrySearch" />

                    <PendingLabel v-else-if="searchIsPending" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'searching.text')" />

                    <template v-else>
                        <ActionWrapper
                            v-for="document in searchResults"
                            :key="document.id"
                            class="flex w-full flex-col items-start border-b border-separator py-3 text-left"
                            @click="handleOpenDocument(document)"
                        >
                            <div class="flex max-w-full items-center gap-x-2">
                                <Tag :color="DOCUMENT_TYPE_COLORS[document.type]" :text="libraryDocumentTypeLabels[document.type]" />
                                <div class="truncate text-sm font-medium">{{ document.title }}</div>
                            </div>
                            <p class="mt-1 text-xs text-subtle">{{ document.source }}</p>
                        </ActionWrapper>

                        <div v-if="searchResults.length === 0" class="py-8 text-center text-sm text-muted">{{ t(TEXT, 'noResults.text') }}</div>
                    </template>
                </div>

                <!-- Index ─ Browse by folder. Documents holds the guide, whose groups open as folders inside it. -->
                <div v-else>
                    <template v-if="activeTypeId">
                        <ErrorNotice v-if="activeTypeId === 'document' && contentsFailure" :failures="[contentsFailure]" @retry="handleRetryContents" />

                        <PendingLabel v-else-if="activeTypeId === 'document' && contentsArePending" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'loading.text')" />

                        <template v-else>
                            <ActionWrapper
                                v-for="entry in indexEntries"
                                :key="entry.id"
                                class="flex w-full items-center justify-between border-b border-separator py-2.5 text-left last:border-b-0"
                                @click="handleOpenEntry(entry)"
                            >
                                <span class="truncate text-sm font-medium">{{ entry.label }}</span>
                                <!-- Only a folder has a count, which is how a folder is told from a document. -->
                                <span v-if="entry.slug === undefined" class="ml-2 flex-none text-xs text-subtle">{{ countDocuments(entry) }}</span>
                            </ActionWrapper>

                            <div v-if="indexEntries.length === 0" class="py-8 text-center text-sm text-muted">{{ t(TEXT, 'folderEmpty.text') }}</div>
                        </template>
                    </template>

                    <template v-else>
                        <ActionWrapper
                            v-for="folder in indexFolders"
                            :key="folder.id"
                            class="flex w-full items-center justify-between border-b border-separator py-2.5 text-left last:border-b-0"
                            @click="handleOpenFolder(folder.id)"
                        >
                            <span class="truncate text-sm font-medium">{{ folder.label }}</span>
                            <span class="ml-2 flex-none text-xs text-subtle">{{ folder.count }}</span>
                        </ActionWrapper>
                    </template>
                </div>
            </div>
        </ScrollArea>

        <!-- Covers this pane, but stops at its edge: the chat beside it is
             untouched, and the document carries its own close. -->
        <!-- Keyed by the document, so a link that opens another one starts it at the top. -->
        <LibraryDocumentPanel
            v-if="activeDocument"
            :key="activeDocument.id"
            :slug="activeDocument.id"
            :source="activeDocument.source"
            :title="activeDocument.title"
            :type-label="libraryDocumentTypeLabels[activeDocument.type]"
            @close="handleCloseDocument"
            @follow-link="handleFollowLink"
        />
    </div>
</template>
