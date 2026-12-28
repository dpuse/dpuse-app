/* eslint-disable vue/one-component-per-file -- Test files can define several small components to mount. */
// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, defineComponent, h, type PropType, reactive } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── DPUse Framework
import type { ConnectionConfig, DataViewConfig, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { Action } from '@/components/ui/config/configCard';
import { changeDataView } from '@/features/studio/dataViews/_state/dataViewDraft';
import { connectionLocalisedConfigs } from '@/state/configs';
import SelectConnectionList from '@/features/studio/dataViews/selectConnection/SelectConnectionList.vue';
import { settle } from '~/tests/support/settle';
import { t } from '@/state/locale';
import type { TaskConfig } from '@/components/ui/taskBar';
import { TEXT } from '@/features/studio/dataViews/selectConnection/SelectConnectionList_.json';
import { DATA_VIEW_ADD_ACTION_ID, DATA_VIEW_STEP_ACTION_ID } from '@/features/studio/dataViews/_state/dataViews';

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { openDialog } = vi.hoisted(() => ({ openDialog: vi.fn<(dialogId: string) => Promise<void>>() }));

// The connection dialog belongs to the app's frame, so the list only asks for it to be opened.
vi.mock('@/state/dialogs', async (importOriginal) => ({ ...(await importOriginal<object>()), useDialogs: (): object => ({ openDialog }) }));

// The app's own router is not built here, so a navigation is only waited for.
vi.mock('@/router', () => ({
    ignoreReportedNavigationFailure: async (navigation: Promise<unknown>): Promise<void> => {
        await navigation;
    }
}));

// The app builds its connections from the connectors it is sent, so the list is replaced here with one a test can set,
// and a connection is looked up in it.
vi.mock('@/state/configs', async (importOriginal) => {
    const { shallowRef } = await import('vue');
    const connectionLocalisedConfigs = shallowRef<{ id: string }[]>([]);
    const findConnectionLocalisedConfig = (id?: string): object | undefined => connectionLocalisedConfigs.value.find((config) => config.id === id);
    return { ...(await importOriginal<object>()), connectionLocalisedConfigs, findConnectionLocalisedConfig };
});

// A pick is handed to the draft, which has its own tests, so the list is only checked for what it hands over.
vi.mock('@/features/studio/dataViews/_state/dataViewDraft', async (importOriginal) => ({ ...(await importOriginal<object>()), changeDataView: vi.fn() }));

// The list reads the data view on screen, its saved copy and every saved data view through these hooks, so each is a
// ref a test can set.
vi.mock('@/features/studio/dataViews/_state/dataViews', async (importOriginal) => {
    const { ref } = await import('vue');
    const state = { dataViewConfig: ref<DataViewConfig>(), dataViewConfigs: ref<DataViewConfig[]>([]), savedDataViewConfig: ref<DataViewConfig>() };
    return {
        ...(await importOriginal<object>()),
        useCurrentDataView: (): object => ({ data: state.dataViewConfig, savedData: state.savedDataViewConfig }),
        useDataViews: (): object => ({ data: state.dataViewConfigs }),
        stateForTest: state
    };
});

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type ConnectionLocalisedConfig = LocalisedConfig<ConnectionConfig>;

interface StateForTest {
    dataViewConfig: { value: DataViewConfig | undefined };
    dataViewConfigs: { value: DataViewConfig[] };
    savedDataViewConfig: { value: DataViewConfig | undefined };
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// 'Soon' is a planned connection: its connector has no actions yet.
const CONNECTION_LOCALISED_CONFIGS = [buildConnection('work', 'Work', ['listNodes']), buildConnection('local', 'Local', ['listNodes']), buildConnection('soon', 'Soon', [])];

const TASK_LOCALISED_CONFIG = { id: 'connection', label: 'Select Connection' } as LocalisedConfig<TaskConfig>;

// The panes need a measured layout that jsdom cannot give, so this stand-in shows the header, the floating add pill
// when it is given a label, every card, the empty list's placeholder, and the picked connection's detail or what the
// detail pane says without one. It exposes the layout the list reads, which each test sets through 'layout'.
const GridDetailPanelStub = defineComponent({
    props: {
        addLabel: { type: String, default: undefined },
        dataSource: { type: Object as PropType<{ rowCount: number; rows: ConnectionLocalisedConfig[] }>, required: true as const },
        selectedItem: { type: Object as PropType<ConnectionLocalisedConfig>, default: undefined }
    },
    emits: ['add'],
    setup(properties, { emit, expose, slots }) {
        expose({
            detailPaneIsVisible: computed(() => layout.detailPaneIsVisible),
            gridPaneIsVisible: computed(() => layout.gridPaneIsVisible),
            isNarrow: computed(() => layout.isNarrow)
        });
        return (): ReturnType<typeof h> =>
            h('div', [
                slots.header?.({ isSplit: layout.isSplit }),
                properties.addLabel == null
                    ? undefined
                    : h(
                          'button',
                          {
                              'data-test': 'floating-add',
                              onClick: () => {
                                  emit('add');
                              }
                          },
                          properties.addLabel
                      ),
                ...properties.dataSource.rows.map((item) => slots.item?.({ isSplit: layout.isSplit, item, openDetail })),
                properties.dataSource.rowCount === 0 ? slots['no-items']?.() : undefined,
                properties.selectedItem ? slots.detail?.({ item: properties.selectedItem, close: vi.fn() }) : h('div', { 'data-test': 'no-selection' }, slots['no-selection']?.())
            ]);
    }
});

// The card has its own look, so it stands in as a button to pick it, a button for each of its actions and its note.
const ConfigCardStub = defineComponent({
    props: {
        actions: { type: Array as PropType<Action<ConnectionConfig>[]>, default: (): Action<ConnectionConfig>[] => [] },
        config: { type: Object as PropType<ConnectionLocalisedConfig>, required: true as const },
        isDisabled: Boolean,
        isInert: Boolean,
        selected: Boolean
    },
    emits: ['click'],
    setup(properties, { emit, slots }) {
        return (): ReturnType<typeof h> =>
            h(
                'div',
                {
                    'data-card': properties.config.id,
                    'data-disabled': String(properties.isDisabled),
                    'data-inert': String(properties.isInert),
                    'data-selected': String(properties.selected)
                },
                [
                    h('button', {
                        'data-test': 'pick',
                        onClick: () => {
                            emit('click');
                        }
                    }),
                    ...properties.actions.map((action) =>
                        h('button', {
                            'data-test': action.typeId,
                            onClick: () => {
                                action.onClick(properties.config);
                            }
                        })
                    ),
                    h('span', { 'data-test': 'note' }, slots.note?.())
                ]
            );
    }
});

// The connection's detail has its own screen, so it stands in as the connection's name and its Delete and Hide buttons.
const SelectConnectionPanelStub = defineComponent({
    props: { connectionLocalisedConfig: { type: Object as PropType<ConnectionLocalisedConfig>, default: undefined } },
    emits: ['close', 'delete', 'hide'],
    setup(properties, { emit }) {
        return (): ReturnType<typeof h> =>
            h('div', { 'data-test': 'connection-panel' }, [
                properties.connectionLocalisedConfig?.label,
                h('button', {
                    'data-test': 'delete',
                    onClick: () => {
                        emit('delete');
                    }
                }),
                h('button', {
                    'data-test': 'hide',
                    onClick: () => {
                        emit('hide');
                    }
                })
            ]);
    }
});

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// What the panel tells the list about its panes. A wide panel shows the list and the detail side by side.
const layout = reactive({ detailPaneIsVisible: true, gridPaneIsVisible: true, isNarrow: false, isSplit: true });

const openDetail = vi.fn<() => void>();

const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('select connection list', () => {
    beforeEach(async () => {
        const state = await getState();
        state.dataViewConfig.value = undefined;
        state.dataViewConfigs.value = [];
        state.savedDataViewConfig.value = undefined;
        setConnections(CONNECTION_LOCALISED_CONFIGS);
        Object.assign(layout, { detailPaneIsVisible: true, gridPaneIsVisible: true, isNarrow: false, isSplit: true });
        openDetail.mockClear();
        openDialog.mockClear();
        vi.mocked(changeDataView).mockClear();

        // The data view's pill belongs to the layout around the list, so its two places for a step's actions stand here.
        const addAction = document.createElement('div');
        addAction.id = DATA_VIEW_ADD_ACTION_ID;
        const stepAction = document.createElement('div');
        stepAction.id = DATA_VIEW_STEP_ACTION_ID;
        document.body.replaceChildren(addAction, stepAction);
    });

    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        setConnections([]);
    });

    describe('add pill', () => {
        it('shows a card for every connection, with the floating add pill under the list', async () => {
            const wrapper = await mountList();

            expect(wrapper.findAll('[data-card]').map((card) => card.attributes('data-card'))).toStrictEqual(['work', 'local', 'soon']);
            expect(wrapper.get('[data-test="floating-add"]').text()).toBe(t(TEXT, 'connection.label'));
            expect(findPillButton(DATA_VIEW_ADD_ACTION_ID)).toBeNull();
        });

        it('moves the add action into the data view’s pill when the list fills the pane, and takes it away with the list', async () => {
            layout.isNarrow = true;
            const wrapper = await mountList();

            expect(wrapper.find('[data-test="floating-add"]').exists()).toBe(false);
            expect(findPillButton(DATA_VIEW_ADD_ACTION_ID)?.getAttribute('aria-label')).toBe(t(TEXT, 'connection.label'));

            layout.gridPaneIsVisible = false;
            await settle();

            expect(findPillButton(DATA_VIEW_ADD_ACTION_ID)).toBeNull();
        });

        it.each([
            ['beside its detail', false],
            ['filling the pane', true]
        ])('leaves the add pill out of an empty list %s, whose placeholder has the add button', async (_name, isNarrow) => {
            setConnections([]);
            layout.isNarrow = isNarrow;
            const wrapper = await mountList();

            expect(wrapper.get('[data-region="EmptyPlaceholder"] p').text()).toBe(t(TEXT, 'connection.empty.text'));
            expect(wrapper.find('[data-test="floating-add"]').exists()).toBe(false);
            expect(findPillButton(DATA_VIEW_ADD_ACTION_ID)).toBeNull();
        });

        it('opens the connection dialog from the floating add pill', async () => {
            const wrapper = await mountList();

            await wrapper.get('[data-test="floating-add"]').trigger('click');

            expect(openDialog.mock.calls).toStrictEqual([['connection']]);
        });

        it('opens the connection dialog from the add action in the data view’s pill', async () => {
            layout.isNarrow = true;
            await mountList();

            findPillButton(DATA_VIEW_ADD_ACTION_ID)?.click();

            expect(openDialog.mock.calls).toStrictEqual([['connection']]);
        });

        it('opens the connection dialog from the empty list’s button', async () => {
            setConnections([]);
            const wrapper = await mountList();

            await wrapper.get('[data-region="EmptyPlaceholder"] button').trigger('click');

            expect(openDialog.mock.calls).toStrictEqual([['connection']]);
        });
    });

    describe('picking a connection', () => {
        it('keeps Select dimmed, with the reason, and asks for a connection to be selected until one is picked', async () => {
            const wrapper = await mountList();
            const selectButton = findPillButton(DATA_VIEW_STEP_ACTION_ID);

            expect(selectButton?.disabled).toBe(true);
            expect(selectButton?.title).toBe(t(TEXT, 'detail.select.disabled.text'));
            expect(wrapper.get('[data-test="no-selection"]').text()).toBe(t(TEXT, 'noSelection.text'));
        });

        it('starts a new data view on the picked connection, marks its card and shows its detail', async () => {
            const wrapper = await mountList();

            await pickCard(wrapper, 'work');

            expect(vi.mocked(changeDataView).mock.calls).toStrictEqual([[expect.objectContaining({ connectionId: 'work' })]]);
            expect(wrapper.get('[data-card="work"]').attributes('data-selected')).toBe('true');
            expect(wrapper.get('[data-card="local"]').attributes('data-selected')).toBe('false');
            expect(wrapper.get('[data-test="connection-panel"]').text()).toBe('Work');
            expect(findPillButton(DATA_VIEW_STEP_ACTION_ID)?.disabled).toBe(false);
        });

        it('completes the task and opens the item step from Select', async () => {
            const router = await buildRouter('new');
            const wrapper = await mountList(router);
            await pickCard(wrapper, 'work');

            findPillButton(DATA_VIEW_STEP_ACTION_ID)?.click();
            await settle();

            expect(wrapper.emitted('task-completed')).toStrictEqual([[TASK_LOCALISED_CONFIG]]);
            expect(router.currentRoute.value.name).toBe('item');
            expect(router.currentRoute.value.params.dataViewId).toBe('new');
        });

        it('picks a connection and opens the item step from its Open action', async () => {
            const router = await buildRouter('new');
            const wrapper = await mountList(router);

            await wrapper.get('[data-card="local"] [data-test="open"]').trigger('click');
            await settle();

            expect(vi.mocked(changeDataView).mock.calls).toStrictEqual([[expect.objectContaining({ connectionId: 'local' })]]);
            expect(wrapper.emitted('task-completed')).toStrictEqual([[TASK_LOCALISED_CONFIG]]);
            expect(router.currentRoute.value.name).toBe('item');
        });

        it('dims a planned connection, with a note and no Open action, and does not pick it', async () => {
            const wrapper = await mountList();
            const card = wrapper.get('[data-card="soon"]');

            expect(card.attributes('data-disabled')).toBe('true');
            expect(card.get('[data-test="note"]').text()).toBe(t(TEXT, 'planned.text'));
            expect(card.find('[data-test="open"]').exists()).toBe(false);

            await pickCard(wrapper, 'soon');

            expect(changeDataView).not.toHaveBeenCalled();
            expect(wrapper.get('[data-card="soon"]').attributes('data-selected')).toBe('false');
        });

        it('makes the picked card inert only when its detail shows beside the list', async () => {
            const wrapper = await mountList();
            await pickCard(wrapper, 'work');

            expect(wrapper.get('[data-card="work"]').attributes('data-inert')).toBe('true');
            expect(wrapper.get('[data-card="local"]').attributes('data-inert')).toBe('false');

            layout.isSplit = false;
            await settle();

            expect(wrapper.get('[data-card="work"]').attributes('data-inert')).toBe('false');
        });
    });

    describe('a saved data view', () => {
        it('starts with the data view’s own connection picked', async () => {
            const state = await getState();
            state.dataViewConfig.value = buildDataView('a', 'local');
            state.savedDataViewConfig.value = state.dataViewConfig.value;
            const wrapper = await mountList(await buildRouter('a'));

            expect(wrapper.get('[data-card="local"]').attributes('data-selected')).toBe('true');
            expect(wrapper.get('[data-test="connection-panel"]').text()).toBe('Local');
            expect(findPillButton(DATA_VIEW_STEP_ACTION_ID)?.disabled).toBe(false);
        });

        it('opens the detail again, and changes nothing, when the picked card is tapped', async () => {
            const state = await getState();
            state.dataViewConfig.value = buildDataView('a', 'local');
            state.savedDataViewConfig.value = state.dataViewConfig.value;
            const wrapper = await mountList(await buildRouter('a'));

            await pickCard(wrapper, 'local');

            expect(openDetail).toHaveBeenCalledTimes(1);
            expect(changeDataView).not.toHaveBeenCalled();
        });

        it('clears the later steps when a different connection is picked, because they came from the one it replaces', async () => {
            const state = await getState();
            const dataViewConfig = {
                ...buildDataView('a', 'local'),
                connectionNodeConfig: { id: 'people.csv' },
                readingConfig: { encodingId: 'utf-8' }
            } as unknown as DataViewConfig;
            state.dataViewConfig.value = dataViewConfig;
            state.savedDataViewConfig.value = dataViewConfig;
            const wrapper = await mountList(await buildRouter('a'));

            await pickCard(wrapper, 'work');

            expect(vi.mocked(changeDataView).mock.calls).toStrictEqual([
                [
                    {
                        ...dataViewConfig,
                        connectionId: 'work',
                        connectionNodeConfig: undefined,
                        readingConfig: undefined,
                        sampleConfig: undefined,
                        contentAuditConfig: undefined,
                        columnChoiceConfigs: undefined
                    }
                ]
            ]);
        });

        it('brings back the saved data view, with its later steps, when its connection is picked again', async () => {
            const state = await getState();
            const savedDataViewConfig = { ...buildDataView('a', 'local'), connectionNodeConfig: { id: 'people.csv' } } as unknown as DataViewConfig;
            state.savedDataViewConfig.value = savedDataViewConfig;
            state.dataViewConfig.value = buildDataView('a', 'work');
            const wrapper = await mountList(await buildRouter('a'));

            await pickCard(wrapper, 'local');

            expect(vi.mocked(changeDataView).mock.calls).toStrictEqual([[savedDataViewConfig]]);
        });

        it('picks nothing while the data view is still loading, because the pick is a choice for that data view', async () => {
            const wrapper = await mountList(await buildRouter('a'));

            await pickCard(wrapper, 'work');

            expect(changeDataView).not.toHaveBeenCalled();
            expect(wrapper.get('[data-card="work"]').attributes('data-selected')).toBe('false');
        });
    });

    describe('removal confirmation', () => {
        it.each([
            ['delete', 0, undefined],
            ['delete', 1, 'delete.inUse.one.text'],
            ['hide', 0, undefined],
            ['hide', 2, 'hide.inUse.other.text']
        ] as const)('asks before a %s, naming the %i data views that use the connection', async (action, count, inUseKey) => {
            const state = await getState();
            state.dataViewConfigs.value = [...Array.from({ length: count }, (_, index) => buildDataView(`used-${String(index)}`, 'work')), buildDataView('other', 'local')];
            const wrapper = await mountList();
            await pickCard(wrapper, 'work');

            await wrapper.get(`[data-test="connection-panel"] [data-test="${action}"]`).trigger('click');
            await settle();

            const questionText = t(TEXT, `${action}.confirm.text`, { name: 'Work' });
            const dialog = document.querySelector('[data-region="ConfirmDialog"]');
            expect(dialog?.querySelector('p')?.textContent).toBe(inUseKey == null ? questionText : `${questionText} ${t(TEXT, inUseKey, { count })}`);
            expect(dialog?.textContent).toContain(t(TEXT, `${action}.confirm.title`));
            expect([...(dialog?.querySelectorAll('button') ?? [])].map((button) => button.textContent.trim())).toContain(t(TEXT, `${action}.confirm.label`));
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildConnection(id: string, label: string, actionNames: string[]): ConnectionLocalisedConfig {
    return { id, label, description: '', connectorConfig: { id: `${id}Connector`, actionNames, categoryId: 'fileStore' } } as unknown as ConnectionLocalisedConfig;
}

function buildDataView(id: string, connectionId: string): DataViewConfig {
    return { id, label: { en: id }, description: {}, icon: null, iconDark: null, typeId: 'dataView', connectionId } as DataViewConfig;
}

// The list is a plain ref here, in place of the app's computed one.
function setConnections(configs: ConnectionLocalisedConfig[]): void {
    (connectionLocalisedConfigs as unknown as { value: ConnectionLocalisedConfig[] }).value = configs;
}

async function getState(): Promise<StateForTest> {
    const module_ = (await import('@/features/studio/dataViews/_state/dataViews')) as unknown as { stateForTest: StateForTest };
    return module_.stateForTest;
}

// The step of the data view named in the URL: 'new' for one being added, or a saved data view's id.
async function buildRouter(dataViewId = 'new'): Promise<Router> {
    const component = { render: (): null => null };
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { name: 'connection', path: '/dataViews/:dataViewId/connections', component },
            { name: 'item', path: '/dataViews/:dataViewId/items', component }
        ]
    });
    await router.push(`/dataViews/${dataViewId}/connections`);
    await router.isReady();
    return router;
}

async function mountList(router?: Router): Promise<VueWrapper> {
    const wrapper = mount(SelectConnectionList, {
        attachTo: document.body, // The step's actions are placed in the data view's pill, which is elsewhere in the document.
        props: { taskLocalisedConfig: TASK_LOCALISED_CONFIG },
        global: {
            plugins: [router ?? (await buildRouter())],
            stubs: { ConfigCard: ConfigCardStub, GridDetailPanel: GridDetailPanelStub, SelectConnectionPanel: SelectConnectionPanelStub }
        }
    });
    wrappers.push(wrapper);
    await settle();
    await vi.dynamicImportSettled(); // The empty list's placeholder loads when it is first shown, which takes longer than the ticks waited for.
    await settle();
    return wrapper;
}

async function pickCard(wrapper: VueWrapper, connectionId: string): Promise<void> {
    await wrapper.get(`[data-card="${connectionId}"] [data-test="pick"]`).trigger('click');
    await settle();
}

// The button a step has placed in the data view's pill, which is outside the list's own element.
function findPillButton(placeId: string): HTMLButtonElement | null {
    return document.querySelector<HTMLButtonElement>(`#${placeId} button`);
}
