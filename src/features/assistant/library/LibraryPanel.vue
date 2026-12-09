<script setup lang="ts">
// The library half of the assistant split: an index of the knowledge base, browsed by folder, which becomes a flat
// result list while a search is running. There is no mode switch — the query decides, so the two can never disagree
// about which is showing.
//
// The search field and the trail stay at the top of the pane on every page, and only the area below them changes: a
// folder's list, the search results, or a page. A search can therefore start from anywhere, and the trail always says
// where the user is and leads back.

// ── External Dependencies & Registrations
import { computed } from 'vue';
import { refDebounced } from '@vueuse/core';

import { t } from '@/state/locale';
import { TEXT } from './LibraryPanel_.json';

// ── Local Framework
import { useQueryFailure } from '@/services/queryClient';
import { type KnowledgeBaseEntry, resolveKnowledgeBaseSlug, useKnowledgeBaseContents, useKnowledgeBaseSearch } from './_knowledgeBase';
import { type LibraryDocument, useAssistantLibrary } from '@/features/assistant/_assistantLibrary';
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

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Drawn as a house in the trail, so the wording survives only as the label a reader hears and the tooltip — 'TaskTrail'
// names the icon by it.
const ROOT_LABEL = 'Library';

const PATH_LABEL_SEPARATOR = ' › '; // Between the folders a document sits in, where they are shown on one line.

// How long the search waits after the last key, so a search runs for what the user typed rather than for each letter.
const SEARCH_DELAY_MS = 300;

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { path, query, searchHasQuery, setPath } = useAssistantLibrary();

// ── Knowledge Base ─ The contents, a folder for each section of the DPUse website, and the pages that match the search.
const { data: contents, error: contentsError, isPending: contentsArePending, refetch: refetchContents } = useKnowledgeBaseContents();
const debouncedQuery = refDebounced(query, SEARCH_DELAY_MS);
const { data: searchMatches, error: searchError, isFetching: searchIsFetching, refetch: refetchSearch } = useKnowledgeBaseSearch(() => debouncedQuery.value.trim());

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
// the trail, so the trail ends with the page's folder, which leads back to it.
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
    return { items, label: t(TEXT, 'trail.aria') };
});

// A search waits for the user to stop typing, so it is also pending while the query on screen is ahead of the one
// searched for.
const searchIsPending = computed(() => searchIsFetching.value || query.value.trim() !== debouncedQuery.value.trim());

// The search covers every page of the knowledge base, so a match the contents do not list, such as a page left out of
// the website's sidebars, is left out.
const searchResults = computed((): LibraryDocument[] => (searchMatches.value ?? []).flatMap((match) => documentsBySlug.value.get(match.slug) ?? []));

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

// A result opens in its own place in the index and ends the search, so the trail shows where the page is.
function handleOpenSearchResult(document: LibraryDocument): void {
    setPath(document.path);
    query.value = '';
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

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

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
    <div class="flex min-h-0 min-w-0 flex-1 flex-col" data-region="LibraryPanel">
        <!-- 'min-w-0' is load-bearing: this is a flex item of its pane, and a flex item's default 'min-width: auto' is
             its content's minimum, not zero. Without it a long row widens the panel rather than scrolling inside it,
             and the pane overflows the split. -->

        <!-- Header ─ The search field and the trail, on every page. They sit outside the scroller, so what is below
             scrolls under neither. 'px-page' matches the margins the scrollers keep on their sides, and 'max-w-prose'
             the column they hold, so the field and the trail stay in line with the list or page below them. The line
             under them is as wide as that column, not the pane, so it reads as the top of the page below it. -->
        <div class="flex-none px-page pt-4">
            <div class="mx-auto max-w-prose border-b border-separator pb-1.5">
                <LibrarySearchInput />

                <!-- Trail Row ─ As tall as the house icon's hover fill, because 'TaskTrail' clips what overflows its row.
                     'contain-inline-size' stops a trail of several folders widening the column to fit every name,
                     so the trail cuts its names short instead. -->
                <div class="mt-2 flex h-8.5 items-center text-sm contain-inline-size">
                    <TaskTrail class="min-w-0 flex-1" v-bind="trail" />
                </div>
            </div>
        </div>

        <!-- Page ─ Hidden by a search rather than closed, so clearing the query returns the user to the page. Keyed by
             the page, so a link that opens another one starts it at the top. -->
        <LibraryDocumentPanel
            v-if="currentDocument && !searchHasQuery"
            :key="currentDocument.id"
            :slug="currentDocument.id"
            :title="currentDocument.title"
            @follow-link="handleFollowLink"
        />

        <ScrollArea v-else class="flex flex-1 flex-col" scroll-area-padding-left="var(--spacing-page)">
            <!-- One column, declared once and on one element, which is also what keeps it one width: 'max-w-prose' is
                 65ch, and 'ch' resolves against the font size of whatever element carries it, so the same class on a
                 'text-sm' row would yield a narrower column than the header's.
                 The rows carry no right padding of their own — the scroller reserves the page margin there for its thumb,
                 which mirrors its left padding and leaves the column centred on the pane. -->
            <div class="mx-auto max-w-prose">
                <!-- Search ─ A flat list of what matches, whatever folder or page the index was left on. The path is
                     kept rather than cleared, so clearing the query returns the user to where they were browsing. -->
                <div v-if="searchHasQuery">
                    <ErrorNotice v-if="searchFailure" :failures="[searchFailure]" @retry="handleRetrySearch" />

                    <PendingLabel v-else-if="searchIsPending" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'searching.text')" />

                    <template v-else>
                        <ActionWrapper
                            v-for="document in searchResults"
                            :key="document.id"
                            class="flex w-full flex-col items-start border-b border-separator py-3 text-left"
                            @click="handleOpenSearchResult(document)"
                        >
                            <div class="flex max-w-full items-center gap-x-2">
                                <Tag :text="document.section" />
                                <div class="truncate text-sm font-medium">{{ document.title }}</div>
                            </div>
                            <p class="mt-1 text-xs text-subtle">{{ document.source }}</p>
                        </ActionWrapper>

                        <div v-if="searchResults.length === 0" class="py-8 text-center text-sm text-muted">{{ t(TEXT, 'noResults.text') }}</div>
                    </template>
                </div>

                <!-- Index ─ Browse by folder. The top level has a folder for each section of the DPUse website, whose
                     groups open as folders inside it. -->
                <div v-else>
                    <ErrorNotice v-if="contentsFailure" :failures="[contentsFailure]" @retry="handleRetryContents" />

                    <PendingLabel v-else-if="contentsArePending" class="py-8 text-center text-sm text-muted" :label="t(TEXT, 'loading.text')" />

                    <template v-else>
                        <ActionWrapper
                            v-for="entry in indexEntries"
                            :key="entry.id"
                            class="flex w-full items-center justify-between border-b border-separator py-2.5 text-left last:border-b-0"
                            @click="handleOpenEntry(entry)"
                        >
                            <span class="truncate text-sm font-medium">{{ entry.label }}</span>
                            <!-- Only a folder has a count, which is how a folder is told from a page. -->
                            <span v-if="entry.slug === undefined" class="ml-2 flex-none text-xs text-subtle">{{ countDocuments(entry) }}</span>
                        </ActionWrapper>

                        <div v-if="indexEntries.length === 0" class="py-8 text-center text-sm text-muted">{{ t(TEXT, 'folderEmpty.text') }}</div>
                    </template>
                </div>
            </div>
        </ScrollArea>
    </div>
</template>
