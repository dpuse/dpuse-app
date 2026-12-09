// ── External Dependencies & Registrations
import { computed, type ComputedRef, type Ref, watch } from 'vue';

// ── Local Framework
import type { DataSource } from '@/composables/useDataWindow';
import { type PluginsRouteParameterName, usePluginsRoute } from './usePluginsRoute';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface PluginsSelection<T> {
    activeItem: ComputedRef<T | undefined>;
    dataSource: ComputedRef<DataSource<T>>;
    selectItem: (item: T) => void;
}

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// A plugins list's selection lives in the 'plg' query parameter, as its 'id' part unless another is named, so a tab
// click that drops that part also clears it. Until 'isRetrievalFinalised', an empty list may only be pending, so the row count stays unknown and
// an unmatched id is kept.
export function usePluginsSelection<T extends { id: string }>(
    items: Readonly<Ref<T[]>>,
    isRetrievalFinalised: () => boolean,
    isSelectable: (item: T) => boolean = () => true,
    parameterName: PluginsRouteParameterName = 'id'
): PluginsSelection<T> {
    const { routeId, setRouteId } = usePluginsRoute(parameterName);

    const activeItem = computed(() => (routeId.value === undefined ? undefined : items.value.find((item) => isSelectable(item) && item.id === routeId.value)));
    const dataSource = computed<DataSource<T>>(() => ({ rowCount: isRetrievalFinalised() ? items.value.length : undefined, rows: items.value }));

    watch(
        [routeId, activeItem, isRetrievalFinalised],
        ([newRouteId, newActiveItem, newIsRetrievalFinalised]) => {
            if (newRouteId !== undefined && newActiveItem === undefined && newIsRetrievalFinalised) setRouteId(undefined);
        },
        { immediate: true }
    );

    function selectItem(item: T): void {
        setRouteId(activeItem.value?.id === item.id ? undefined : item.id);
    }

    return { activeItem, dataSource, selectItem };
}
