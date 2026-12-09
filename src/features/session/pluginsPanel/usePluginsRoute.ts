// ── External Dependencies & Registrations
import { computed, type ComputedRef } from 'vue';
import { type LocationQueryRaw, useRoute, useRouter } from 'vue-router';

// ── Local Framework
import { replaceRouteQuery } from '@/router';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// 'id' is the item selected on a tab. 'modelId' is a model selected inside the context in 'id'.
export type PluginsRouteParameterName = 'id' | 'modelId';

interface PluginsRoute {
    routeId: ComputedRef<string | undefined>;
    routeName: ComputedRef<string>;
    openTab: (tabName: string) => void;
    setRouteId: (id?: string) => void;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const HOME_TAB_NAME = 'home';

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// The open tab and its selection, shared by the plugins dialog and every tab panel in it. A dialog has no routes of its
// own, so all three are kept in one query parameter, 'plg', as 'tab/id/modelId', and a reload or a shared link opens on
// the same plugin. Setting 'id' drops 'modelId', because a model id means nothing in another context. Setting 'modelId'
// keeps 'id', the context the model is in. Every change replaces the history entry, as opening and closing a dialog do,
// so Back never reopens a dialog the user has closed.
export function usePluginsRoute(parameterName: PluginsRouteParameterName = 'id'): PluginsRoute {
    const route = useRoute();
    const router = useRouter();

    const segments = computed(() => (typeof route.query.plg === 'string' ? route.query.plg.split('/').filter((segment) => segment !== '') : []));
    const routeId = computed(() => segments.value[parameterName === 'modelId' ? 2 : 1]);
    const routeName = computed(() => segments.value[0] ?? HOME_TAB_NAME);

    function openTab(tabName: string): void {
        void replaceRouteQuery(router, { plg: tabName === HOME_TAB_NAME ? undefined : tabName });
    }

    function setRouteId(id?: string): void {
        const [tabName, contextId] = segments.value;
        const newSegments = parameterName === 'modelId' ? [tabName, contextId, id] : [tabName, id];
        void replaceRouteQuery(router, { plg: newSegments.filter((segment) => segment != null).join('/') });
    }

    return { routeId, routeName, openTab, setRouteId };
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The query that opens the plugins dialog on one plugin, for a link from elsewhere in the app.
export function constructPluginQuery(tabName: string, id: string): LocationQueryRaw {
    return { dlg: 'plugins', plg: `${tabName}/${id}` };
}
