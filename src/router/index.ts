// ── External Dependencies & Registrations
import { type Component, shallowRef } from 'vue';
import { createRouter, createWebHistory, isNavigationFailure, type LocationQuery, type LocationQueryRaw, NavigationFailureType, type Router } from 'vue-router';
import type { RouteLocation, RouteLocationRaw, RouteRecordRaw } from 'vue-router';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { raiseAppFailure } from '@/state/errors';
import { unsavedWorkIsPresent } from '@/state/unsavedWork';
import { addDevelopmentFaults, type AsyncPanelSimulation, VISIBLE_DELAY_MS } from '@/utilities/index.ts';
import { canReloadForNewAppVersion, reloadForNewAppVersion } from '@/state/appVersion';

// ── Static Components
import StudioHome from '@/features/studio/StudioHome.vue'; // Static, so it downloads with the entry chunk. vue-router fetches the first screen on every start, even when only the assistant shows.

// ── Dynamic Components
// Every loader is wrapped so that a failed chunk can be reported by name, and so that loading one raises the spinner.
// The number is the nesting level of the 'RouterView' that renders the component. The one in 'App.vue' is 0, the one
// inside a layout such as 'DataViewsLayout' is 1, and the one inside 'DataViewsOverview' is 2. 'assertViewDepths'
// checks these against the route table at startup in Dev environment.
const DataViewsLayout = defineLazyLoader('DataViewsLayout', 0, () => import('@/features/studio/dataViews/DataViewsLayout.vue'));
const DataViewsOverview = defineLazyLoader('DataViewsOverview', 1, () => import('@/features/studio/dataViews/overview/DataViewsOverview.vue'));
const DataViewDiagram = defineLazyLoader('DataViewDiagram', 2, () => import('@/features/studio/dataViews/overview/DataViewDiagram.vue'));
const DataViewList = defineLazyLoader('DataViewList', 2, () => import('@/features/studio/dataViews/overview/DataViewList.vue'));
const SelectConnectionList = defineLazyLoader('SelectConnectionList', 1, () => import('@/features/studio/dataViews/selectConnection/SelectConnectionList.vue'));
const SelectItemPanel = defineLazyLoader('SelectItemPanel', 1, () => import('@/features/studio/dataViews/selectItem/SelectItemPanel.vue'));
const ExploreDataPanel = defineLazyLoader('ExploreDataPanel', 1, () => import('@/features/studio/dataViews/exploreData/ExploreDataPanel.vue'));
const EventQueriesLayout = defineLazyLoader('EventQueriesLayout', 0, () => import('@/features/studio/eventQueries/EventQueriesLayout.vue'));
const EventQueriesOverview = defineLazyLoader('EventQueriesOverview', 1, () => import('@/features/studio/eventQueries/EventQueriesOverview.vue'));
const EventQueryDiagram = defineLazyLoader('EventQueryDiagram', 2, () => import('@/features/studio/eventQueries/EventQueryDiagram.vue'));
const EventQueryList = defineLazyLoader('EventQueryList', 2, () => import('@/features/studio/eventQueries/EventQueryList.vue'));
const PresentationsPanel = defineLazyLoader('PresentationsPanel', 0, () => import('@/features/studio/presentations/PresentationsPanel.vue'));
const DataAppsPanel = defineLazyLoader('DataAppsPanel', 0, () => import('@/features/studio/dataApps/DataAppsPanel.vue'));
const SetupLayout = defineLazyLoader('SetupLayout', 0, () => import('@/features/studio/setup/SetupLayout.vue'));
const SetupHome = defineLazyLoader('SetupHome', 1, () => import('@/features/studio/setup/SetupHome.vue'));
const ContextList = defineLazyLoader('ContextList', 1, () => import('@/features/studio/setup/context/ContextList.vue'));
const PluginList = defineLazyLoader('PluginList', 1, () => import('@/features/studio/setup/plugins/PluginList.vue'));
const ThemePanel = import.meta.env.DEV ? defineLazyLoader('ThemePanel', 0, () => import('@/features/studio/theme/ThemePanel.vue')) : undefined; // Development only. Production builds drop the branch, so the page is never built.

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A lazy route component is just a loader function, so the label and depth ride on it as properties. They are there
// for 'assertViewDepths', which reads them straight off the route table.
interface RouteComponentLoader {
    (): Promise<Component>;
    label: string;
    viewDepth: number;
}

// Query changes waiting to be written to one router's URL.
interface QueryUpdate {
    changes: LocationQueryRaw;
    flush: Promise<void> | undefined; // The write that will include changes made now. Cleared once that write starts.
    settled: Promise<void>; // The latest write. The next one waits for it, so it reads the URL that write produced.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const APP_ROUTES: RouteRecordRaw[] = [
    {
        path: '/',
        children: [
            { name: 'studio', path: '', component: StudioHome },
            {
                path: 'dataViews',
                component: DataViewsLayout,
                children: [
                    {
                        path: '',
                        component: DataViewsOverview,
                        children: [
                            { name: 'dataViews', path: '', redirect: redirectToDataViewsView }, // Kept for the studio's own links.
                            { name: 'dataViewDiagram', path: 'diagram/:connectorId?/:connectionId?/:dataViewId?', component: DataViewDiagram }, // The connector and connection the diagram has been drilled down to.
                            { name: 'dataViewList', path: 'list/:dataViewId?', component: DataViewList }
                        ]
                    },
                    {
                        path: ':dataViewId',
                        children: [
                            { path: '', redirect: (to) => ({ name: 'dataViewList', params: to.params, query: removeOldDataViewsQuery(to.query) }) }, // An old link to a selected data view.
                            { name: 'connection', path: 'connections', component: SelectConnectionList },
                            { name: 'item', path: 'items', component: SelectItemPanel },
                            { path: 'content', redirect: (to) => ({ name: 'item', params: to.params, query: to.query }) }, // The audit moved into the item step, so an old link lands there.
                            { name: 'data', path: 'data', component: ExploreDataPanel }
                        ]
                    }
                ]
            },
            {
                path: 'eventQueries',
                component: EventQueriesLayout,
                children: [
                    {
                        path: '',
                        component: EventQueriesOverview,
                        children: [
                            { name: 'eventQueries', path: '', redirect: (to) => ({ name: 'eventQueryList', query: to.query }) }, // Kept for the studio's own links. Opens on the list.
                            { name: 'eventQueryDiagram', path: 'diagram/:areaId?/:modelId?/:entityId?/:eventId?/:eventQueryId?', component: EventQueryDiagram }, // The area, model, entity and event the diagram has been drilled down to, and the event query selected under the event.
                            { name: 'eventQueryList', path: 'list/:eventQueryId?', component: EventQueryList }
                        ]
                    },
                    { path: ':areaId/:modelId?/:entityId?', redirect: (to) => ({ name: 'eventQueryDiagram', params: to.params, query: to.query }) } // An old link to a level of the diagram.
                ]
            },
            { name: 'presentations', path: 'presentations', component: PresentationsPanel },
            { name: 'dataApps', path: 'dataApps', component: DataAppsPanel },
            {
                path: 'setup',
                component: SetupLayout,
                children: [
                    { name: 'setup', path: '', component: SetupHome },
                    { name: 'connectors', path: 'connectors/:id?', component: PluginList },
                    { name: 'contexts', path: 'contexts/:id?/:modelId?', component: ContextList }, // The selected context, and the model selected inside it.
                    { name: 'presenters', path: 'presenters/:id?', component: PluginList },
                    { name: 'cookbooks', path: 'cookbooks/:id?', component: PluginList },
                    { name: 'tools', path: 'tools/:id?', component: PluginList }
                ]
            },
            ...(ThemePanel ? [{ name: 'theme', path: 'theme', component: ThemePanel }] : [])
        ]
    },
    { path: '/:catchAll(.*)', redirect: '/' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Which 'RouterView' level is waiting on a chunk, or undefined when none is. Each host shows a spinner when this
// matches its own level. It is the only busy signal there is: 'RouterView' gives no feedback during a navigation, it
// just keeps the old screen up until the new one is ready.
export const navigationPendingDepth = shallowRef<number | undefined>();

// The level waiting on a chunk, held until 'VISIBLE_DELAY_MS' has passed and the timer copies it into
// 'navigationPendingDepth'. The delay stops a fast load flashing a spinner.
const pending = { depth: undefined as number | undefined, timer: undefined as ReturnType<typeof setTimeout> | undefined };

const queryUpdatesByRouter = new WeakMap<Router, QueryUpdate>();

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function createAppRouter(): Router {
    const router = createRouter({
        history: createWebHistory(import.meta.env.BASE_URL),
        routes: APP_ROUTES
    });

    if (import.meta.env.DEV) assertViewDepths(APP_ROUTES);

    // Once a newer version is deployed, moving to another screen loads it as a fresh page instead, so the user arrives
    // on the new version. A change to the query alone, such as opening a pane or dialog, is left alone, and so is a move
    // while there is unsaved work, which the reload would lose.
    router.beforeEach((to, from) => {
        if (to.path === from.path || unsavedWorkIsPresent.value || !canReloadForNewAppVersion()) return true;
        reloadForNewAppVersion(to.fullPath);
        return false;
    });

    // Runs for completed and aborted navigations. Ones that error reach only 'router.onError'. Both clear the spinner.
    router.afterEach((_to, _from, failure) => {
        // A cancelled navigation was replaced by a newer one, which may still be loading chunks. The newer one clears
        // the spinner when it finishes.
        if (isNavigationFailure(failure, NavigationFailureType.cancelled)) return;
        clearNavigationPending();
    });

    // A failed navigation never reached a view, so there is no region that could render the error and it goes to the
    // app-level failure dialog.
    router.onError((error, to) => {
        clearNavigationPending();

        // The URL never changed, so a reload would otherwise fetch the page the user was leaving. Passing the
        // abandoned destination lets it finish the journey instead.
        const data = { typeId: 'navigation' };
        raiseAppFailure(new AppError('Navigation failed.', 'dpuse-app.router.createAppRouter', { data, cause: error }), { reloadPath: to.fullPath });
    });

    return router;
}

// A failed navigation is already reported by 'router.onError' in 'createAppRouter', so a caller only needs to stop the
// rejection being reported a second time as unhandled. Never rejects, so it can be awaited or left to run.
export async function ignoreReportedNavigationFailure(navigation: Promise<unknown>): Promise<void> {
    try {
        await navigation;
    } catch {
        // Already reported by 'router.onError'.
    }
}

// Changes the URL query without leaving the screen. Changes made in the same tick are merged into one 'router.replace',
// and each write waits for the one before, so no change is lost to another that read the URL before it was updated. An
// undefined value removes the parameter. Never rejects, as 'ignoreReportedNavigationFailure'.
export function replaceRouteQuery(router: Router, changes: LocationQueryRaw): Promise<void> {
    const queryUpdate = queryUpdatesByRouter.get(router) ?? { changes: {}, flush: undefined, settled: Promise.resolve() };
    queryUpdatesByRouter.set(router, queryUpdate);
    Object.assign(queryUpdate.changes, changes);
    queryUpdate.flush ??= writeQueryUpdate(router, queryUpdate);
    queryUpdate.settled = queryUpdate.flush;
    return queryUpdate.flush;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The depths are hand-written, so a re-nested route would silently show the wrong level's spinner and nothing else
// would catch it. A record with no component of its own (':dataViewId') does not add a level, matching how 'RouterView'
// treats it. Logs rather than throws: a misplaced spinner is not worth blocking startup for.
function assertViewDepths(routes: RouteRecordRaw[], depth = 0): void {
    for (const route of routes) {
        const loader = 'component' in route ? (route.component as Partial<RouteComponentLoader> | undefined) : undefined;
        if (loader?.viewDepth != null && loader.viewDepth !== depth) {
            console.error(`Route component '${loader.label ?? route.path}' declares view depth ${String(loader.viewDepth)} but sits at ${String(depth)}.`);
        }
        if (route.children) assertViewDepths(route.children, loader == null ? depth : depth + 1);
    }
}

// The screen opens on the list. An old link chose the view and the diagram's level in the query, so one that asks for
// the diagram, or names a connector, still opens it. The level is kept only with its connector, because a connection
// alone would be read as a connector.
function redirectToDataViewsView(to: RouteLocation): RouteLocationRaw {
    const { dvConnection, dvConnector, dvView } = to.query;
    const query = removeOldDataViewsQuery(to.query);
    if (dvView !== 'diagram' && typeof dvConnector !== 'string') return { name: 'dataViewList', query };
    const connectorId = typeof dvConnector === 'string' ? dvConnector : null; // Null leaves an optional part out of the path.
    const connectionId = connectorId != null && typeof dvConnection === 'string' ? dvConnection : null;
    return { name: 'dataViewDiagram', params: { connectorId, connectionId }, query };
}

function clearNavigationPending(): void {
    clearTimeout(pending.timer);
    pending.depth = pending.timer = undefined;
    navigationPendingDepth.value = undefined;
}

// eslint-disable-next-line unicorn/no-unnecessary-parameters -- Kept for the development-only load simulation, switched on by passing one at a call site.
function defineLazyLoader(label: string, depth: number, loader: () => Promise<Component>, simulation?: AsyncPanelSimulation): RouteComponentLoader {
    const developmentLoader = addDevelopmentFaults(loader, label, simulation);
    const routeLoader = (): Promise<Component> => {
        // Tells the 'RouterView' at this level to show a spinner while the chunk is fetched. The shallowest level
        // wins, since its spinner covers the levels below. Delayed, so a fast load does not flash one.
        if (pending.depth == null || depth < pending.depth) {
            pending.depth = depth;
            pending.timer ??= setTimeout(() => (navigationPendingDepth.value = pending.depth), VISIBLE_DELAY_MS);
        }

        const componentPromise = loadRouteComponent(label, developmentLoader);
        void componentPromise.catch(() => {
            // Stops a duplicate report. vue-router starts every level's loader at once but listens to them one at a
            // time, so a chunk failing before its turn has no listener and the browser reports it as unhandled.
            // Nothing is lost: 'router.onError' still gets it.
        });
        return componentPromise;
    };
    routeLoader.label = label;
    routeLoader.viewDepth = depth;
    return routeLoader;
}

// Loads the chunk, wrapping any failure in an error that names the component.
async function loadRouteComponent(label: string, loader: () => Promise<Component>): Promise<Component> {
    try {
        return await loader();
    } catch (error) {
        const data = { componentName: label, typeId: 'componentLoad' };
        throw new AppError(`Failed to load the ${label} route component.`, 'dpuse-app.router.loadRouteComponent', { data, cause: error });
    }
}

function removeOldDataViewsQuery(query: LocationQuery): LocationQuery {
    const { dvConnection: _dvConnection, dvConnector: _dvConnector, dvView: _dvView, ...otherQuery } = query;
    return otherQuery;
}

async function writeQueryUpdate(router: Router, queryUpdate: QueryUpdate): Promise<void> {
    await queryUpdate.settled;
    const query = { ...router.currentRoute.value.query, ...queryUpdate.changes };
    queryUpdate.changes = {};
    queryUpdate.flush = undefined;
    await ignoreReportedNavigationFailure(router.replace({ query }));
}
