// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, inject, nextTick, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import MasterDetailPanel from '@/components/ui/MasterDetailPanel.vue';
import { TEXT as SHEET_TEXT } from '@/components/ui/SheetHeader_.json';
import SheetHeader from '@/components/ui/SheetHeader.vue';
import { t } from '@/state/locale';
import { gridDetailIsWide, gridDetailWidthKey } from '@/components/ui/grid/gridDetail';

// jsdom lays nothing out, so the panel's measured width is set by each test, and its foot is at the bottom of the screen.
vi.mock('@vueuse/core', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useElementBounding: (): object => ({ bottom: ref(BODY_HEIGHT) }),
    useElementSize: (): object => ({ height: ref(BODY_HEIGHT), width: bodyWidth })
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const BODY_HEIGHT = 800;
const NARROW_WIDTH = 400;
const WIDE_WIDTH = 1200;

// Stands for a detail's header, which reads what the panel says about the detail's two widths.
const WidthProbe = defineComponent({
    setup() {
        const detailWidth = inject(gridDetailWidthKey, null);
        return (): ReturnType<typeof h> =>
            h('div', { 'data-can-change': String(detailWidth?.canChange.value), 'data-offered': String(detailWidth?.isOffered.value), 'data-test': 'width' });
    }
});

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const bodyWidth = ref(0);
const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('master detail panel', () => {
    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        gridDetailIsWide.value = true;
    });

    it('shows both panes side by side when there is room', () => {
        const wrapper = mountPanel(WIDE_WIDTH, { selectedItem: { id: 'a' } });

        expect(wrapper.get('[data-test="master"]').isVisible()).toBe(true);
        expect(wrapper.get('[data-test="detail"]').isVisible()).toBe(true);
        expect(wrapper.get('[data-test="master"]').attributes('data-split')).toBe('true');
    });

    it('shows the selected item’s detail and its action, and the placeholder with nothing selected', async () => {
        const wrapper = mountPanel(WIDE_WIDTH, { selectedItem: { id: 'a' } });

        expect(wrapper.get('[data-test="detail"]').text()).toBe('a');
        expect(wrapper.find('[data-test="action"]').exists()).toBe(true);
        expect(wrapper.find('[data-test="placeholder"]').exists()).toBe(false);

        await wrapper.setProps({ selectedItem: undefined });

        expect(wrapper.find('[data-test="detail"]').exists()).toBe(false);
        expect(wrapper.find('[data-test="action"]').exists()).toBe(false);
        expect(wrapper.find('[data-test="placeholder"]').exists()).toBe(true);
    });

    it('keeps the detail as it is when the same item arrives as a new object', async () => {
        const wrapper = mountPanel(WIDE_WIDTH, { selectedItem: { id: 'a' } });
        const detailElement = wrapper.get('[data-test="detail"]').element;

        await wrapper.setProps({ selectedItem: { id: 'a' } });

        expect(wrapper.get('[data-test="detail"]').element).toBe(detailElement);
    });

    it('shows only the detail of an item already selected when there is no room for both', () => {
        const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } });

        expect(wrapper.get('[data-test="master"]').isVisible()).toBe(false);
        expect(wrapper.get('[data-test="detail"]').isVisible()).toBe(true);
    });

    it('shows only the master pane on a narrow screen with nothing selected', () => {
        const wrapper = mountPanel(NARROW_WIDTH, {});

        expect(wrapper.get('[data-test="master"]').isVisible()).toBe(true);
        expect(wrapper.get('[data-test="placeholder"]').isVisible()).toBe(false);
    });

    it('shows the master pane first on a narrow screen when the detail starts closed', () => {
        const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' }, isDetailInitiallyClosed: true });

        expect(wrapper.get('[data-test="master"]').isVisible()).toBe(true);
        expect(wrapper.get('[data-test="detail"]').isVisible()).toBe(false);
    });

    it('shows the detail beside the master pane once a narrow panel is given room', async () => {
        const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' }, isDetailInitiallyClosed: true });

        bodyWidth.value = WIDE_WIDTH;
        await nextTick();

        expect(wrapper.get('[data-test="master"]').isVisible()).toBe(true);
        expect(wrapper.get('[data-test="detail"]').isVisible()).toBe(true);
    });

    describe('with a detail that is a document', () => {
        it('gives the detail one of two widths side by side, at most half the panel, and animates the change', async () => {
            const wrapper = mountPanel(WIDE_WIDTH, { isDetailResizable: true, selectedItem: { id: 'a' } });
            const detailPane = findDetailPane(wrapper);

            expect(detailPane.style.width).toBe('min(640px, 50%)');
            expect(detailPane.classList.contains('transition-[width]')).toBe(true);
            expect(detailPane.classList.contains('border-l')).toBe(true);

            gridDetailIsWide.value = false;
            await nextTick();
            expect(detailPane.style.width).toBe('min(400px, 50%)');
        });

        it('offers the two widths to the detail’s header only side by side, and says when the panel has no room for them to differ', async () => {
            const wrapper = mountPanel(WIDE_WIDTH, { isDetailResizable: true, selectedItem: { id: 'a' } });
            const probe = wrapper.get('[data-test="width"]');
            expect(probe.attributes()).toMatchObject({ 'data-can-change': 'true', 'data-offered': 'true' });

            bodyWidth.value = 800; // Twice the narrow width, so both widths come to half the panel.
            await nextTick();
            expect(probe.attributes()).toMatchObject({ 'data-can-change': 'false', 'data-offered': 'true' });

            bodyWidth.value = NARROW_WIDTH;
            await nextTick();
            expect(probe.attributes('data-offered')).toBe('false');
            expect(findDetailPane(wrapper).style.width).toBe('');
        });

        it('lets the panes share the row, and offers no widths, when the detail is not a document', () => {
            const wrapper = mountPanel(WIDE_WIDTH, { selectedItem: { id: 'a' } });

            expect(findDetailPane(wrapper).style.width).toBe('');
            expect(wrapper.get('[data-test="width"]').attributes('data-offered')).toBe('false');
            expect(wrapper.find('[role="separator"]').exists()).toBe(false);
        });
    });

    describe('with a summary', () => {
        it('keeps the master pane on a narrow screen, with the detail as a sheet at its lowest', () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);

            expect(wrapper.get('[data-test="master"]').isVisible()).toBe(true);
            expect(findSheet(wrapper).attributes('data-position')).toBe('summary');
            expect(wrapper.find('[data-test="summary"]').exists()).toBe(false); // The top of the detail names the selection.
            expect(wrapper.get('[data-test="detail"]').text()).toBe('a');
            expect(wrapper.find('[data-test="action"]').exists()).toBe(true);
            expect(isInert(wrapper, 'detail')).toBe(false);
        });

        it('shows the summary, not a closed detail, when the detail starts closed', () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' }, isDetailInitiallyClosed: true }, true);

            expect(findSheet(wrapper).attributes('data-position')).toBe('summary');
        });

        it('keeps the sheet closed with nothing selected, and has none beside the detail', () => {
            expect(findSheet(mountPanel(NARROW_WIDTH, {}, true)).attributes('data-position')).toBe('closed');
            expect(
                mountPanel(WIDE_WIDTH, { selectedItem: { id: 'a' } }, true)
                    .find('[role="region"]')
                    .exists()
            ).toBe(false);
        });

        it('raises the sheet one height for each click on its handle, and lowers it to the summary from the top', async () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);
            const sheet = findSheet(wrapper);

            await sheet.get(`[aria-label="${t(SHEET_TEXT, 'handle.expand.aria')}"]`).trigger('click');
            expect(sheet.attributes('data-position')).toBe('half');
            expect(isInert(wrapper, 'detail')).toBe(false);

            await sheet.get(`[aria-label="${t(SHEET_TEXT, 'handle.expand.aria')}"]`).trigger('click');
            expect(sheet.attributes('data-position')).toBe('full');
            expect(isInert(wrapper, 'master')).toBe(true); // Covered, so out of reach.

            await sheet.get(`[aria-label="${t(SHEET_TEXT, 'handle.collapse.aria')}"]`).trigger('click');
            expect(sheet.attributes('data-position')).toBe('summary');
        });

        it('keeps the sheet at its height when the selection changes', async () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);
            await findSheet(wrapper)
                .get(`[aria-label="${t(SHEET_TEXT, 'handle.expand.aria')}"]`)
                .trigger('click');

            await wrapper.setProps({ selectedItem: { id: 'b' } });

            expect(findSheet(wrapper).attributes('data-position')).toBe('half');
            expect(wrapper.get('[data-test="detail"]').text()).toBe('b');
        });

        it('follows a drag of its handle, then settles on the height nearest to where it is let go', async () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);
            const sheet = findSheet(wrapper);
            const header = wrapper.getComponent(SheetHeader);

            header.vm.$emit('drag', 120);
            await nextTick();
            expect((sheet.element as HTMLElement).style.height).toBe('120px'); // jsdom lays nothing out, so the drag starts from no height.

            header.vm.$emit('dragEnd', 120);
            await nextTick();
            expect(sheet.attributes('data-position')).toBe('half');

            header.vm.$emit('dragEnd', 10); // Too short to count.
            await nextTick();
            expect(sheet.attributes('data-position')).toBe('half');

            header.vm.$emit('dragEnd', -BODY_HEIGHT); // All the way down.
            await nextTick();
            expect(sheet.attributes('data-position')).toBe('closed');
        });

        it('raises the close button over content scrolled under it, and lowers it at the top or for a new selection', async () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);
            const closeButton = (): ReturnType<VueWrapper['get']> => findSheet(wrapper).get(`[aria-label="${t(SHEET_TEXT, 'close.aria')}"]`);
            const detail = wrapper.get('[data-test="detail"]').element as HTMLElement;
            Object.defineProperties(detail, { clientHeight: { value: 100 }, scrollHeight: { value: 400 }, scrollTop: { value: 50, writable: true } });
            await nextTick(); // The scroll listener is added once the sheet has rendered.

            detail.dispatchEvent(new Event('scroll'));
            await nextTick();
            expect(closeButton().classes()).toContain('shadow-md');

            detail.scrollTop = 0;
            detail.dispatchEvent(new Event('scroll'));
            await nextTick();
            expect(closeButton().classes()).not.toContain('shadow-md');

            detail.scrollTop = 50;
            detail.dispatchEvent(new Event('scroll'));
            await wrapper.setProps({ selectedItem: { id: 'b' } });
            expect(closeButton().classes()).not.toContain('shadow-md');
        });

        it('leaves the close button as it is when only a sideways scroller moves', async () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);
            const detail = wrapper.get('[data-test="detail"]').element as HTMLElement;
            Object.defineProperties(detail, { clientHeight: { value: 100 }, scrollHeight: { value: 100 }, scrollTop: { value: 0 } });
            await nextTick();

            detail.dispatchEvent(new Event('scroll'));
            await nextTick();

            expect(
                findSheet(wrapper)
                    .get(`[aria-label="${t(SHEET_TEXT, 'close.aria')}"]`)
                    .classes()
            ).not.toContain('shadow-md');
        });

        it('closes the sheet from its close button and on Escape, keeping the item selected, and shows it again when asked', async () => {
            const wrapper = mountPanel(NARROW_WIDTH, { selectedItem: { id: 'a' } }, true);
            const sheet = findSheet(wrapper);
            expect(wrapper.get('[data-test="master"]').attributes('data-detail-shown')).toBe('true');

            await sheet.get(`[aria-label="${t(SHEET_TEXT, 'close.aria')}"]`).trigger('click');
            expect(sheet.attributes('data-position')).toBe('closed');
            expect(wrapper.get('[data-test="master"]').attributes('data-detail-shown')).toBe('false');

            await wrapper.get('[data-test="master"]').trigger('click'); // The stand-in asks for the detail when clicked.
            expect(sheet.attributes('data-position')).toBe('summary');

            await wrapper.get('[data-test="master"]').trigger('keydown', { key: 'Escape' });
            expect(sheet.attributes('data-position')).toBe('closed');
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountPanel(width: number, properties: { isDetailInitiallyClosed?: boolean; isDetailResizable?: boolean; selectedItem?: { id: string } }, hasSummary = false): VueWrapper {
    bodyWidth.value = width;
    const wrapper = mount(MasterDetailPanel, {
        attachTo: document.body, // 'isVisible' reads the styles of an element on the page.
        props: properties,
        slots: {
            master: ({ detailIsShown, isSplit, openDetail }: { detailIsShown: boolean; isSplit: boolean; openDetail: () => void }) =>
                h('div', { 'data-detail-shown': String(detailIsShown), 'data-split': String(isSplit), 'data-test': 'master', onClick: openDetail, tabindex: 0 }),
            detail: ({ item, close }: { item: { id: string }; close: () => void }) =>
                h('div', { 'data-test': 'detail' }, [item.id, h('button', { 'data-test': 'close', onClick: close }), h(WidthProbe)]),
            ...(hasSummary && { 'detail-summary': ({ item }: { item: { id: string } }): ReturnType<typeof h> => h('div', { 'data-test': 'summary' }, item.id) }),
            'detail-action': () => h('button', { 'data-test': 'action' }),
            'no-selection': () => h('div', { 'data-test': 'placeholder' })
        }
    });
    wrappers.push(wrapper);
    return wrapper;
}

function findDetailPane(wrapper: VueWrapper): HTMLElement {
    const detailPane = wrapper.get('[data-test="detail"]').element.closest<HTMLElement>('.\\@container');
    if (detailPane == null) throw new Error('No detail pane.');
    return detailPane;
}

function findSheet(wrapper: VueWrapper): ReturnType<VueWrapper['get']> {
    return wrapper.get('[role="region"]');
}

// jsdom has no 'inert' property, so Vue writes it as an attribute, whose value says whether it is on.
function isInert(wrapper: VueWrapper, name: string): boolean {
    return wrapper.get(`[data-test="${name}"]`).element.closest('[inert="true"]') != null;
}
