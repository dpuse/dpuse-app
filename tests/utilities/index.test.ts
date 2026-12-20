/* eslint-disable vue/one-component-per-file -- Test files can define several small components to mount. */
// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

// ── Local Framework
import { hasReportedAppError } from '@/observability/errorTracking';
import { markStaleDeployError } from '@/state/errors';
import { settle } from '~/tests/support/settle';
import { defineLazyComponent, showModalDialog } from '@/utilities/index.ts';

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Stands in for a panel that publishes an imperative API, which is the only kind a template ref on a panel is for.
const ExposingPanel = defineComponent({
    setup(_properties, { expose }) {
        expose({ sendMessage: echo });
    },
    template: '<div data-region="ExposingPanel" />'
});

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('defineLazyComponent', () => {
    // The failure component reaches the screen through 'defineAsyncComponent's 'errorComponent' option, which is easy
    // to wire in a way that renders its template while never running its script — see the note in
    // 'defineLazyComponent'. These assert the whole path, not just that something rendered: a silent version of this
    // shipped for a long time.
    describe('load failure', () => {
        it('shows and reports the failure in the panel’s place', async () => {
            vi.mocked(hasReportedAppError).mockClear();
            const wrapper = await render(defineLazyComponent(failToLoad, 'FaultPanel'));

            expect(wrapper.find('[data-region="ErrorNotice"]').exists()).toBe(true);
            expect(wrapper.text()).toContain('Failed to load the FaultPanel component.');
            expect(hasReportedAppError).toHaveBeenCalledOnce();
        });

        it('failureOwnsScreen shows an overlay’s failure as a dismissible modal rather than in its place', async () => {
            history.replaceState({}, '', '/');
            const onDismiss = vi.fn();
            const panel = defineLazyComponent(() => Promise.resolve(defineComponent({ template: '<div />' })), 'OverlayPanel', {
                failureOwnsScreen: { onDismiss },
                simulation: { failsToLoad: true }
            });
            const wrapper = mount(defineComponent({ render: () => h(panel) }), { attachTo: document.body });
            await settle();

            expect(wrapper.find('[data-region="ErrorDialog"]').exists()).toBe(true);
            expect(wrapper.find('[data-region="ErrorNotice"]').exists()).toBe(false);
            (wrapper.find('dialog').element as HTMLDialogElement).close(); // As Escape and the close button both do.
            await settle(); // The dismissal waits for the fade-out, so it lands a tick later.
            expect(onDismiss).toHaveBeenCalledOnce();
            wrapper.unmount();
        });

        it('pre-existing simulation option works too', async () => {
            history.replaceState({}, '', '/');
            const wrapper = await render(defineLazyComponent(() => Promise.resolve(defineComponent({ template: '<div />' })), 'SimPanel', { simulation: { failsToLoad: true } }));
            expect(wrapper.find('[data-region="ErrorNotice"]').exists()).toBe(true);
        });

        it('retries the load in place rather than reloading the document', async () => {
            history.replaceState({}, '', '/');
            const state = { attempts: 0 };
            const panel = defineLazyComponent(() => {
                state.attempts++;
                return state.attempts === 1 ? Promise.reject(new Error('First attempt fails.')) : Promise.resolve(defineComponent({ template: '<div data-region="Loaded" />' }));
            }, 'RetryPanel');

            const wrapper = await render(panel);
            expect(wrapper.find('[data-region="ErrorNotice"]').exists()).toBe(true);

            await wrapper.findComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
            await settle();

            // Vue drops its cached request when a load fails, so remounting the panel is a fresh attempt, not a replay.
            expect(state.attempts).toBe(2);
            expect(wrapper.find('[data-region="Loaded"]').exists()).toBe(true);
            expect(wrapper.find('[data-region="ErrorNotice"]').exists()).toBe(false);
        });

        it('offers both recoveries, so a misjudged classification is not a dead end', async () => {
            const wrapper = await render(defineLazyComponent(failToLoad, 'BothPanel'));

            expect(wrapper.text()).toContain('Retry');
            expect(wrapper.text()).toContain('Reload');
            expect(wrapper.text()).not.toContain('Cancel'); // Only the dialog offers it, where it is the close action.
        });

        it('covers the space the panel would have occupied, rather than sitting inside it', async () => {
            const wrapper = await render(defineLazyComponent(failToLoad, 'CoveringPanel'));

            // The panel never arrived, so its whole region is what failed — 'flex-auto' is what covers it in the
            // layout.
            expect(wrapper.find('[data-region="ErrorNotice"]').classes()).toContain('flex-auto');
        });

        it('tells the user a stale chunk needs the page reloading, which a retry cannot do', async () => {
            // Marked as Vite's 'vite:preloadError' marks a chunk that a new deployment has deleted.
            const staleError = new TypeError('Failed to fetch dynamically imported module.');
            markStaleDeployError(staleError);
            const wrapper = await render(defineLazyComponent(() => Promise.reject(staleError), 'StalePanel'));
            expect(wrapper.text()).toContain('Reload');
            expect(wrapper.text()).toContain('outdated version');
        });
    });

    // The host forwards attributes by hand, and 'ref' cannot travel that way — Vue takes it off the vnode first. Left
    // unforwarded it fails silently at mount and only bites when the caller reaches through the ref, which is how a
    // panel shipped with an unreachable 'defineExpose'.
    describe('template refs', () => {
        it('binds a caller’s ref to the panel rather than to the host', async () => {
            history.replaceState({}, '', '/');
            // Built outside the render function: a panel created inside it is a new component type on every render,
            // which remounts forever rather than failing.
            const host = defineLazyComponent(() => Promise.resolve(ExposingPanel), 'ExposingPanel');
            const panelReference = ref<{ sendMessage?: (text: string) => string } | null>(null);
            const wrapper = mount(defineComponent({ render: () => h(host, { ref: panelReference }) }));
            await settle();

            expect(wrapper.find('[data-region="ExposingPanel"]').exists()).toBe(true);
            expect(typeof panelReference.value?.sendMessage).toBe('function');
        });
    });
});

// jsdom moves no focus as a dialog opens and has no keyboard focus ring, so both are stood in for: 'showModal' focuses
// the dialog's button, and an element has the ring while it is marked 'data-ring'.
describe('showModalDialog', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('takes the focus ring off the control a dialog focuses when a pointer opened it, and keeps focus there', () => {
        const { button, focus } = openDialog(false);

        expect(document.activeElement).toBe(button);
        expect(focus).toHaveBeenLastCalledWith({ focusVisible: false });
    });

    it('leaves the focus ring when the keyboard opened the dialog', () => {
        const { button, focus } = openDialog(true);

        expect(document.activeElement).toBe(button);
        expect(focus).toHaveBeenCalledTimes(1); // By 'showModal' alone.
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Opens a dialog from an opener that has the keyboard focus ring, or has none as after a pointer press.
function openDialog(openerHasFocusRing: boolean): { button: HTMLButtonElement; focus: MockInstance<HTMLElement['focus']> } {
    document.body.innerHTML = '<button id="opener"></button><dialog><button id="close"></button></dialog>';
    const opener = document.querySelector<HTMLButtonElement>('#opener');
    const dialog = document.querySelector('dialog');
    const button = document.querySelector<HTMLButtonElement>('#close');
    if (!opener || !dialog || !button) throw new Error('The dialog was not built.');

    vi.spyOn(Element.prototype, 'matches').mockImplementation(function hasFocusRing(this: Element) {
        return 'ring' in (this as HTMLElement).dataset;
    });
    if (openerHasFocusRing) {
        opener.dataset.ring = '';
        opener.focus();
    }
    const focus = vi.spyOn(button, 'focus');
    dialog.showModal = (): void => {
        dialog.setAttribute('open', '');
        button.dataset.ring = '';
        button.focus();
    };

    showModalDialog(dialog);
    return { button, focus };
}

async function render(panel: ReturnType<typeof defineLazyComponent>): Promise<ReturnType<typeof mount>> {
    const wrapper = mount(defineComponent({ render: () => h(panel) }));
    await settle();
    return wrapper;
}

function echo(text: string): string {
    return text;
}

// A chunk that cannot be fetched, as the browser reports it when the network drops or a deployment has deleted it.
function failToLoad(): Promise<never> {
    return Promise.reject(new TypeError('Failed to fetch dynamically imported module.'));
}
