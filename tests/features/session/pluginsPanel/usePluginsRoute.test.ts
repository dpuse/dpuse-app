// ── External Dependencies & Registrations
import { defineComponent } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import { type PluginsRouteParameterName, usePluginsRoute } from '@/features/session/pluginsPanel/usePluginsRoute';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('usePluginsRoute', () => {
    it('reads the tab, the selected item and the selected model from the query', async () => {
        const { router } = await mountRoute('?dlg=plugins&plg=contexts/default/hr');

        expect(readRoute(router, 'id')).toEqual({ routeId: 'default', routeName: 'contexts' });
        expect(readRoute(router, 'modelId')).toEqual({ routeId: 'hr', routeName: 'contexts' });
    });

    it('opens on the home tab with nothing selected when the query names no tab', async () => {
        const { router } = await mountRoute('?dlg=plugins');

        expect(readRoute(router, 'id')).toEqual({ routeId: undefined, routeName: 'home' });
    });

    it('opens a tab with nothing selected, and removes the parameter for the home tab', async () => {
        const { route, router } = await mountRoute('?dlg=plugins&plg=contexts/default/hr');

        route.openTab('connectors');
        await flushPromises();
        expect(router.currentRoute.value.query).toEqual({ dlg: 'plugins', plg: 'connectors' });

        route.openTab('home');
        await flushPromises();
        expect(router.currentRoute.value.query).toEqual({ dlg: 'plugins' });
    });

    it('drops the selected model when another item is selected, and keeps the item when a model is selected', async () => {
        const { route, router } = await mountRoute('?dlg=plugins&plg=contexts/default/hr');
        const { route: modelRoute } = mountRouteWith(router, 'modelId');

        modelRoute.setRouteId('finance');
        await flushPromises();
        expect(router.currentRoute.value.query.plg).toBe('contexts/default/finance');

        route.setRouteId('other');
        await flushPromises();
        expect(router.currentRoute.value.query.plg).toBe('contexts/other');

        route.setRouteId();
        await flushPromises();
        expect(router.currentRoute.value.query.plg).toBe('contexts');
    });

    it('replaces the history entry, so Back never returns to a tab of a dialog that has been closed', async () => {
        // The router's own 'history' option is typed without 'state', so the test builds a router on a history it keeps.
        const history = createMemoryHistory();
        const router = createRouter({ history, routes: [{ path: '/', component: { template: '<div />' } }] });
        await router.push('/?dlg=plugins');
        await router.isReady();
        const { route } = mountRouteWith(router, 'id');
        const historyLength = history.state.position;

        route.openTab('connectors');
        await flushPromises();
        route.setRouteId('duckdb');
        await flushPromises();

        expect(history.state.position).toBe(historyLength);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function mountRoute(query: string): Promise<{ route: ReturnType<typeof usePluginsRoute>; router: Router }> {
    const router = await buildMemoryRouter(query);
    return mountRouteWith(router, 'id');
}

// The composable reads the router it is given by a component, so it runs inside one.
function mountRouteWith(router: Router, parameterName: PluginsRouteParameterName): { route: ReturnType<typeof usePluginsRoute>; router: Router } {
    let route: ReturnType<typeof usePluginsRoute> | undefined;
    const Host = defineComponent({
        setup() {
            route = usePluginsRoute(parameterName);
            return renderNothing;
        }
    });
    mount(Host, { global: { plugins: [router] } });
    if (route === undefined) throw new Error('The host component did not run.');
    return { route, router };
}

function readRoute(router: Router, parameterName: PluginsRouteParameterName): { routeId: string | undefined; routeName: unknown } {
    const { route } = mountRouteWith(router, parameterName);
    return { routeId: route.routeId.value, routeName: route.routeName.value };
}

function renderNothing(): null {
    return null;
}
