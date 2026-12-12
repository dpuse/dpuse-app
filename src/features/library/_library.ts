// ── External Dependencies & Registrations
import { useLocalStorage } from '@vueuse/core';
import { computed, type ComputedRef, type Ref, type WritableComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

// ── Local Framework
import { replaceRouteQuery } from '@/router';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One page in the library.
export interface LibraryDocument {
    id: string;
    path: string[]; // The ids of the groups the page sits in, from the root down, then the page's own id.
    section: string; // The section of the website the entry is in, such as 'Guide'.
    title: string;
    source: string; // Where the entry sits within its section, e.g. the folders of the guide a page is in.
}

interface Library {
    // The breadcrumb trail through the index, as group ids from the root down, ending with a page's id while a page is
    // open. Empty at the top level.
    path: ComputedRef<string[]>;
    anchor: ComputedRef<string>; // The heading the open page was opened at, by its anchor on the website. Empty for the top of the page.
    query: WritableComputedRef<string>;
    searchHasQuery: ComputedRef<boolean>;
    setPath: (path: string[], anchor?: string) => void; // Opening a folder or page any other way leaves the anchor out, which clears it.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PATH_SEPARATOR = '/';
const LIBRARY_SEARCH_PREVIEWS_ARE_SHOWN_KEY = 'dpuse-librarySearchPreviewsAreShown';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Whether each search result shows the content of its section under it. Remembered, as the website's search remembers
// its own detailed list.
export const librarySearchPreviewsAreShown: Ref<boolean> = useLocalStorage(LIBRARY_SEARCH_PREVIEWS_ARE_SHOWN_KEY, false);

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// What the library shows, held in the URL so a reload or shared link reopens the same search, folder, page and section. Whether
// the library pane is open is in the URL too, written by 'App.vue' with the other panes. The search bar and the library
// panel are not parent and child, so the URL is also how both read it. Writes replace the history entry, so Back leaves
// the page rather than undoing each keystroke.
export function useLibrary(): Library {
    const route = useRoute();
    const router = useRouter();

    const path = computed<string[]>(() => {
        const parameter = String(route.query.lPath ?? '');
        return parameter.length === 0 ? [] : parameter.split(PATH_SEPARATOR);
    });

    const anchor = computed(() => String(route.query.lAnchor ?? ''));

    const query = computed({
        get: () => String(route.query.lQuery ?? ''),
        set: (newQuery: string) => {
            void replaceRouteQuery(router, { lQuery: newQuery.length === 0 ? undefined : newQuery });
        }
    });

    const searchHasQuery = computed(() => query.value.trim().length > 0);

    function setPath(newPath: string[], newAnchor?: string): void {
        void replaceRouteQuery(router, { lPath: newPath.length === 0 ? undefined : newPath.join(PATH_SEPARATOR), lAnchor: newAnchor === '' ? undefined : newAnchor });
    }

    return { path, anchor, query, searchHasQuery, setPath };
}
