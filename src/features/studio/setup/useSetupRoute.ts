// ── External Dependencies & Registrations
import { computed, type ComputedRef } from 'vue';
import { type RouteRecordNameGeneric, useRoute, useRouter } from 'vue-router';

// ── Local Framework
import { ignoreReportedNavigationFailure } from '@/router';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// 'id' is the item selected on a tab. 'modelId' is a model selected inside the context in 'id'.
export type SetupRouteParameterName = 'id' | 'modelId';

interface SetupRoute {
    routeId: ComputedRef<string | undefined>;
    routeName: ComputedRef<RouteRecordNameGeneric>;
    setRouteId: (id?: string) => void;
}

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// The active route name and selection param shared by every tab route under 'SetupLayout'. 'setRouteId' replaces only
// that param, keeping the current route's name and query unchanged. Setting 'id' drops 'modelId', because a model id
// means nothing in another context. Setting 'modelId' keeps 'id', the context the model is in.
export function useSetupRoute(parameterName: SetupRouteParameterName = 'id'): SetupRoute {
    const route = useRoute();
    const router = useRouter();

    const routeId = computed(() => {
        const value = route.params[parameterName];
        return typeof value === 'string' ? value : undefined;
    });
    const routeName = computed(() => route.name);

    function setRouteId(id?: string): void {
        const parameters = parameterName === 'modelId' ? { id: route.params.id, modelId: id ?? null } : { id: id ?? null };
        void ignoreReportedNavigationFailure(router.replace({ name: route.name ?? undefined, params: parameters, query: route.query }));
    }

    return { routeId, routeName, setRouteId };
}
