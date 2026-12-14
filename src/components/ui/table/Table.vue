<script setup lang="ts" generic="T extends Record<string, number | string | null | undefined>">
// ── External Dependencies & Registrations
import { useVirtualizer } from '@tanstack/vue-virtual';
import { type ColumnDef, type ColumnPinningState, type ColumnSizingState, type ColumnVisibilityState, useTable } from '@tanstack/vue-table';
import { computed, nextTick, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useElementSize, useEventListener, useMutationObserver, useResizeObserver } from '@vueuse/core';

// ── Local Framework
import { constructFittedColumnWidth, HEADER_MENU_WIDTH_PX, HEADER_TAB_INSET_PX } from './tableColumnWidth';
import { type DataSource, useDataWindow } from '@/composables/useDataWindow';

// ── Static Components
import TableCell from './TableRowCell.vue';
import TableColumnPicker from './TableColumnPicker.vue';
import TableHeaderCell from './TableHeaderCell.vue';
import TableResizeLine from './TableResizeLine.vue';
import ScrollThumb, { SCROLL_THUMB_CROSS_INSET } from '../scroll/ScrollThumb.vue';
import { type TableFeatureSet, tableFeatureSet } from './tableFeatures.ts';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const COLUMN_VIRTUALIZATION_THRESHOLD_PX = 2000; // Empirically chosen — below this width, flat rendering is cheaper than virtualizer overhead.
// Before the first column and after the last. With the cells' own 12px it starts and ends the text 16px in, on the page
// edge, while the table and its lines run to the edges of whatever holds it. It scrolls with the columns, so no space is
// kept empty once the table is scrolled sideways.
const EDGE_INSET_PX = 4;
const END_INSET_PX = 16; // The page margin, '--spacing-page' in 'theme.css', so the last column's resize handle sits clear of the screen edge and the scroll thumb.
const ROW_HEIGHT_PX = 36; // One line of text with a little room, so a screen shows as many rows as it comfortably can.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

interface Properties {
    bodyAttributes?: Record<string, boolean | string | undefined>; // Set on the area below the toolbar, such as the role and name of a tab panel the rows are shown in.
    columnDefinitions: ColumnDef<TableFeatureSet, T>[];
    constructCellClass?: (columnId: string, rowIndex: number) => string | undefined; // Marks a cell by what it holds. Every cell is positioned, so a mark can be a layer inside it.
    constructCellTitle?: (columnId: string, rowIndex: number) => string | undefined; // Says in words what a mark on a cell means, on hover.
    dataSource: DataSource<T>;
    cacheBlockSize?: number; // Rows fetched per request. Default: 100.
    maxBlocksInCache?: number; // Maximum blocks held in memory before LRU eviction. Default: 10.
    isColumnFitToVisibleRows?: boolean; // A double click on a column's edge fits it to the rows on screen, for a table that holds only some of its rows. Otherwise it returns to the column's starting width.
    isColumnMenuHidden?: boolean; // Leaves out each column's pin and hide menu, for a table that must show every column as it is.
    isColumnPickerDisabled?: boolean; // Dims the column picker, for a table whose rows are covered by something else for now.
    isColumnPickerHidden?: boolean; // Leaves out the toolbar that shows and hides columns, for a table that only previews data.
    isCollapsedToPinned?: boolean; // Shows only the pinned columns, for a table sharing its space with a detail panel. The rest stay defined, so they return as they were.
    isHeaderTabbed?: boolean; // Draws each column's header as a tab, for a table whose headers also choose the column a detail panel shows.
    isToolbarLineShown?: boolean; // Draws the toolbar's bottom line over a tabbed header too, while something else covers the header and rows.
    label?: string; // Names the table for screen readers.
    hiddenColumnIds?: string[]; // Columns hidden from the start. The column picker can show them.
    pinnedColumnIds?: string[]; // Columns pinned to the left from the start.
    selectedColumnId?: string; // Marks the column whose detail is showing.
    selectedRowIndex?: number; // Marks the row whose detail is showing.
    scrollAreaPaddingBottom?: string; // Room after the last row, as a grid's scroll area has. Less where the table already ends above a status bar.
}
const {
    bodyAttributes,
    columnDefinitions,
    constructCellClass,
    constructCellTitle,
    dataSource,
    cacheBlockSize = 100,
    maxBlocksInCache = 10,
    isCollapsedToPinned,
    isColumnFitToVisibleRows,
    isColumnMenuHidden,
    isColumnPickerDisabled,
    isColumnPickerHidden,
    isHeaderTabbed,
    isToolbarLineShown,
    label,
    hiddenColumnIds = [],
    pinnedColumnIds = [],
    scrollAreaPaddingBottom = 'var(--vertical-scroll-bottom-screen-inset)',
    selectedColumnId,
    selectedRowIndex
} = defineProps<Properties>();

defineSlots<{
    'cell-icon'?(properties: { columnId: string; row: T | undefined; rowIndex: number }): unknown; // Rendered before a cell's value. Its row is given too, for a cell that shows more of the row than its own value.
    'cell-value'?(properties: { columnId: string; rowIndex: number; value: unknown }): unknown; // Rendered in place of a cell's plain value. A cell where it renders nothing shows the plain value.
    'header-detail'?(properties: { columnId: string }): unknown; // Rendered below each column's label, in a taller header.
    'header-label'?(properties: { columnId: string }): unknown; // Rendered in place of each column's plain label, e.g. a button.
    'header-label-end'?(properties: { columnId: string }): unknown; // Rendered at the end of each column's label.
    'header-label-start'?(properties: { columnId: string }): unknown; // Rendered at the start of each column's label.
    'pinned-cell'?(properties: { columnId: string; rowIndex: number; value: unknown }): unknown; // Rendered in place of a left pinned cell's value, e.g. a button.
    'toolbar-end'?(properties: { labelsAreHidden: boolean }): unknown; // Rendered at the right end of the toolbar, after the column picker, for actions that change how the table is viewed. Shows icons alone while 'labelsAreHidden'.
    'toolbar-start'?(properties: { labelsAreHidden: boolean }): unknown; // Rendered at the start of the toolbar, for actions that change what the rows hold. Shows icons alone while 'labelsAreHidden'.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One element scrolls both ways and drives both the row and the column virtualizers. It holds the header as sticky
// content, so the header never lags behind the columns as a separately scrolled header would.
const scrollElement = useTemplateRef<HTMLDivElement>('scroller');
const scrollElementId = useId();
const headerElement = useTemplateRef<HTMLDivElement>('header');
const { height: headerHeight } = useElementSize(headerElement, undefined, { box: 'border-box' });
const savedScrollLeft = ref(0); // Where the table was left, because a browser can reset a hidden element's scroll position.
const savedScrollTop = ref(0);
const verticalThumb = useTemplateRef<InstanceType<typeof ScrollThumb>>('verticalThumb');
const horizontalThumb = useTemplateRef<InstanceType<typeof ScrollThumb>>('horizontalThumb');

// ── Toolbar ─ Fits by its own width rather than the screen's, because the panel holding the table can be narrow on any
// screen.
const toolbarElement = useTemplateRef<HTMLDivElement>('toolbar');
const { width: toolbarWidth } = useElementSize(toolbarElement);
const toolbarLabelsAreHidden = ref(false);
const toolbarFitId = ref(0); // Counts fits, so a fit that a newer one overtook stops.
const toolbarIsFitting = ref(false); // A fit changes the toolbar's content itself, such as a select dropping its value, which must not start another fit.

// ── State - Columns ──────────────────────────────────────────────────────────────────────────────────────────────────

const columnPinningStateMap = shallowRef<ColumnPinningState>({ start: pinnedColumnIds, end: [] });
const columnSizingStateMap = shallowRef<ColumnSizingState>({});
const columnVisibilityStateMap = shallowRef<ColumnVisibilityState>({});

// Column virtualization is only activated when the total initial column width exceeds the threshold.
// Below the threshold, all columns are rendered in a flat flex row — simpler and cheaper.
const columnVirtualisationIsRequired = computed(() => columnDefinitions.reduce((sum, col) => sum + (col.size ?? 150), 0) > COLUMN_VIRTUALIZATION_THRESHOLD_PX);

// ── State - Rows ─────────────────────────────────────────────────────────────────────────────────────────────────────

const { virtualRows, totalSize, visibleRowData } = useDataWindow({
    scrollElement,
    dataSource: () => dataSource,
    cacheBlockSize: () => cacheBlockSize,
    estimateSize: () => ROW_HEIGHT_PX,
    maxBlocksInCache: () => maxBlocksInCache
});

// ── State - Table ────────────────────────────────────────────────────────────────────────────────────────────────────
// `table` and `centerLeafHeaders` must exist before columnVirtualizer is constructed below: useVirtualizer reads
// `count` synchronously during setup, and that getter reads centerLeafHeaders — declaring it later crashes with a
// TDZ ReferenceError the moment column virtualization actually activates (only once columns are wide enough to
// cross the threshold above; no existing usage has hit this path, which is how it went unnoticed).

const table = useTable<TableFeatureSet, T>({
    features: tableFeatureSet,
    get data(): T[] {
        return []; // Always empty — rows are rendered via useDataWindow, never via TanStack Table.
    },
    get columns() {
        return columnDefinitions;
    },
    enableColumnResizing: true,
    defaultColumn: { enableResizing: true, enableHiding: true, enablePinning: true, size: 150 },
    columnResizeMode: 'onEnd', // Snaps on mouse-up — avoids 60fps reactivity cascade during drag.
    state: {
        get columnPinning() {
            return columnPinningStateMap.value;
        },
        get columnSizing() {
            return columnSizingStateMap.value;
        },
        get columnVisibility() {
            return columnVisibilityStateMap.value;
        }
    },
    onColumnVisibilityChange: (updater) => {
        columnVisibilityStateMap.value = typeof updater === 'function' ? updater(columnVisibilityStateMap.value) : updater;
    },
    onColumnPinningChange: (updater) => {
        columnPinningStateMap.value = typeof updater === 'function' ? updater(columnPinningStateMap.value) : updater;
    },
    onColumnSizingChange: (updater) => {
        columnSizingStateMap.value = typeof updater === 'function' ? updater(columnSizingStateMap.value) : updater;
        if (columnVirtualisationIsRequired.value) columnVirtualizer.value.measure();
    }
});

const centerLeafHeaders = computed(() => (isCollapsedToPinned ? [] : table.getCenterLeafHeaders()));

// ── State - Columns (continued) ─────────────────────────────────────────────────────────────────────────────────────
// Constructed only now that centerLeafHeaders exists — see the note above table's declaration.

const columnVirtualizer = useVirtualizer({
    get count() {
        return columnVirtualisationIsRequired.value ? centerLeafHeaders.value.length : 0;
    },
    estimateSize: (index) => centerLeafHeaders.value[index]?.column.getSize() ?? 150,
    getScrollElement: () => scrollElement.value,
    horizontal: true,
    overscan: 3
});

// ── Derived State - Columns ──────────────────────────────────────────────────────────────────────────────────────────

const leftLeafHeaders = computed(() => table.getStartLeafHeaders());
const leftPinnedWidth = computed(() => leftLeafHeaders.value.reduce((sum, header) => sum + header.column.getSize(), 0));
const rightLeafHeaders = computed(() => table.getEndLeafHeaders());
const firstLeafHeaderId = computed(() => (leftLeafHeaders.value.at(0) ?? centerLeafHeaders.value.at(0))?.id);
const rightPinnedWidth = computed(() => rightLeafHeaders.value.reduce((sum, header) => sum + header.column.getSize(), 0));
const totalCenterWidth = computed(() =>
    columnVirtualisationIsRequired.value ? columnVirtualizer.value.getTotalSize() : centerLeafHeaders.value.reduce((sum, header) => sum + header.column.getSize(), 0)
);
const totalWidth = computed(() => leftPinnedWidth.value + totalCenterWidth.value + rightPinnedWidth.value + EDGE_INSET_PX + END_INSET_PX);
// A table collapsed to its pinned columns beside a detail panel is a list, so its columns fill its width and it never
// scrolls sideways.
const contentMinWidth = computed(() => (isCollapsedToPinned ? '100%' : `${String(totalWidth.value)}px`));
const virtualColumns = computed(() => (columnVirtualisationIsRequired.value ? columnVirtualizer.value.getVirtualItems() : []));
// A tabbed header is a step darker, so its white selected tab stands out. Pinned headers set it too, to hide the
// columns that scroll under them.
const headerBackgroundClass = computed(() => (isHeaderTabbed ? 'bg-tab-bar' : 'bg-backdrop'));
// A column's detail covers the rows while a tab is selected, so a resize there would change nothing the user can see.
const columnResizeIsHidden = computed(() => isCollapsedToPinned || (isHeaderTabbed && selectedColumnId != null));

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

useEventListener(scrollElement, 'scroll', saveScroll, { passive: true });
useResizeObserver(scrollElement, restoreScroll);

// Fits the toolbar again whenever its room or its content changes, such as a new language or a different store name.
// Changes made by a fit itself are ignored, or each fit would set off the next.
watch(toolbarWidth, fitToolbar, { flush: 'post' });
useMutationObserver(
    toolbarElement,
    () => {
        if (!toolbarIsFitting.value) void fitToolbar();
    },
    { characterData: true, childList: true, subtree: true }
);

// Only a change to which columns start hidden resets them, so a column the user showed stays shown as the rows load.
watch(
    () => hiddenColumnIds.join('\n'),
    () => {
        columnVisibilityStateMap.value = Object.fromEntries(hiddenColumnIds.map((columnId) => [columnId, false]));
    },
    { immediate: true }
);

// The column virtualizer keeps the widths it measured, so new starting widths need it to measure again.
watch(
    () => columnDefinitions,
    () => {
        if (columnVirtualisationIsRequired.value) columnVirtualizer.value.measure();
    }
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleFitColumn(columnId: string): void {
    const column = table.getColumn(columnId);
    if (!isColumnFitToVisibleRows) {
        column?.resetSize();
        return;
    }
    const values = visibleRowData.value.map((row) => String(row?.[columnId] ?? ''));
    const fittedWidth = constructFittedColumnWidth(String(column?.columnDef.header), values, {
        headerExtraPx: (isColumnMenuHidden ? 0 : HEADER_MENU_WIDTH_PX) + (isHeaderTabbed ? HEADER_TAB_INSET_PX : 0)
    });
    table.setColumnSizing((columnSizing) => ({ ...columnSizing, [columnId]: fittedWidth }));
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Scrolls sideways just far enough to show a chosen column, such as by a detail panel's Previous and Next or a click on
// a tabbed header. A column wider than the view shows from its start. A pinned column is always in view.
function scrollColumnIntoView(columnId: string): void {
    const scroller = scrollElement.value;
    const column = table.getColumn(columnId);
    if (!scroller || column?.getIsPinned() !== false) return;
    const columnStart = column.getStart('center');
    const columnEnd = columnStart + column.getSize();
    const visibleWidth = scroller.clientWidth - leftPinnedWidth.value - rightPinnedWidth.value - EDGE_INSET_PX - END_INSET_PX;
    if (columnStart < scroller.scrollLeft) scroller.scrollTo({ behavior: 'smooth', left: columnStart });
    else if (columnEnd > scroller.scrollLeft + visibleWidth) scroller.scrollTo({ behavior: 'smooth', left: Math.min(columnStart, columnEnd - visibleWidth) });
}

defineExpose({ scrollColumnIntoView });

// ── Scroll Handlers ──────────────────────────────────────────────────────────────────────────────────────────────────

// A hidden table has no size, and the position a browser gives it then is not the user's.
function saveScroll(): void {
    if (!scrollElement.value || scrollElement.value.clientWidth === 0) return;
    savedScrollLeft.value = scrollElement.value.scrollLeft;
    savedScrollTop.value = scrollElement.value.scrollTop;
}

// A table hidden with 'v-show' can come back with its scroll position reset, and no scroll event says so. The virtualizers
// would then keep drawing the rows and columns of the old position, off screen, and leave the table looking empty. Putting
// the position back fixes that, and keeps the user's place.
function restoreScroll(): void {
    if (!scrollElement.value || scrollElement.value.clientWidth === 0) return;
    scrollElement.value.scrollTop = savedScrollTop.value;
    scrollElement.value.scrollLeft = savedScrollLeft.value;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The toolbar is one row. When its labels do not fit it shows icons alone. Measured rather than set by width, because
// what fits depends on the actions and the language. Laid out and measured before the browser paints, so the labels never flicker.
async function fitToolbar(): Promise<void> {
    const element = toolbarElement.value;
    if (element == null || toolbarWidth.value === 0) return;
    const fitId = ++toolbarFitId.value;
    toolbarIsFitting.value = true;
    toolbarLabelsAreHidden.value = false;
    await nextTick();
    if (fitId !== toolbarFitId.value) return;
    toolbarLabelsAreHidden.value = element.scrollWidth > element.clientWidth;
    // The observer hears of each change before 'nextTick' resolves, so it still sees the fit running.
    await nextTick();
    if (fitId === toolbarFitId.value) toolbarIsFitting.value = false;
}

// A tabbed header row has no gap above its tabs, so the selected tab's top border meets the top of the row, as in VS
// Code's panel tabs. The row is as tall as a data row, so the header and the rows below form one even grid.
function constructHeaderRowHeightClass(hasDetail: boolean): string {
    if (isHeaderTabbed) return hasDetail ? 'h-16' : 'h-9';
    return hasDetail ? 'h-17' : 'h-10';
}

// A tabbed header's cell is the tab, padded in from its column so the gap either side, where the resize handle sits,
// shows the header row behind it.
function constructHeaderClass(columnId: string): string | undefined {
    if (isHeaderTabbed) return 'px-1';
    return columnId === selectedColumnId ? 'state-selected' : undefined;
}
</script>

<template>
    <div class="relative flex h-full flex-col overflow-y-hidden" data-region="Table">
        <!-- Toolbar ─ 40px high, as the other toolbars on the data view screens are. Positioned, so a control in it can
             open over the whole row. Clipped, so on a screen too narrow even for its icons it is cut off rather than
             pushing past the page's edge. No bottom line over a tabbed header, whose grey row already marks where the
             table starts, unless something else covers the header. That line is an inset shadow rather than a border,
             because a border takes 1px from the toolbar's 40px, which would move its controls and tabs as it comes and
             goes. The tabs' bars then sit on it. -->
        <div
            v-if="!isColumnPickerHidden"
            ref="toolbar"
            class="relative flex h-10 flex-none items-center gap-x-2 overflow-x-clip px-page text-sm"
            :class="{ 'border-b border-separator': !isHeaderTabbed, 'shadow-[inset_0_-1px_0_var(--color-separator)]': isHeaderTabbed && isToolbarLineShown }"
        >
            <slot name="toolbar-start" :labels-are-hidden="toolbarLabelsAreHidden" />
            <span aria-hidden="true" class="flex-1" />
            <!-- Column Picker ─ With the actions that change how the table is viewed, because showing or hiding a column
                 changes what is on screen, not what the rows hold. -->
            <TableColumnPicker :is-disabled="isColumnPickerDisabled" :is-label-hidden="toolbarLabelsAreHidden" :table="table" />
            <slot name="toolbar-end" :labels-are-hidden="toolbarLabelsAreHidden" />
        </div>

        <div class="relative flex min-h-0 flex-1 flex-col" v-bind="bodyAttributes">
            <div :aria-label="label" class="relative flex min-h-0 flex-1 flex-col" role="table">
                <!-- Room at the end, as a grid's scroll area has, so the last rows can scroll up clear of a floating button. -->
                <div
                    :id="scrollElementId"
                    ref="scroller"
                    class="peer min-h-0 flex-1 scrollbar-none overflow-auto overscroll-none focus-visible:outline-hidden"
                    :style="{ paddingBottom: scrollAreaPaddingBottom }"
                >
                    <div :style="{ minWidth: contentMinWidth }">
                        <!-- Header ─ Sticky inside the one scroller, so the browser moves it sideways with the columns in the same frame
                     and keeps it at the top as the rows scroll. Above the rows, whose pinned cells are sticky too. -->
                        <div ref="header" class="sticky top-0 z-3" role="rowgroup">
                            <div
                                class="flex border-b"
                                :class="[
                                    constructHeaderRowHeightClass($slots['header-detail'] != null),
                                    headerBackgroundClass,
                                    isHeaderTabbed ? 'border-separator' : 'border-boundary'
                                ]"
                                :style="{ minWidth: contentMinWidth }"
                                role="row"
                            >
                                <div class="shrink-0" :style="{ width: EDGE_INSET_PX + 'px' }" />

                                <!-- Left pinned headers -->
                                <div
                                    v-for="leftLeafHeader in leftLeafHeaders"
                                    :key="leftLeafHeader.id"
                                    class="sticky"
                                    :class="[
                                        headerBackgroundClass,
                                        isCollapsedToPinned ? 'min-w-0 flex-1' : 'shrink-0 border-r border-boundary',
                                        constructHeaderClass(leftLeafHeader.column.id)
                                    ]"
                                    role="columnheader"
                                    :style="{
                                        left: leftLeafHeader.column.getStart('start') + 'px',
                                        width: isCollapsedToPinned ? undefined : leftLeafHeader.column.getSize() + 'px',
                                        zIndex: 2
                                    }"
                                >
                                    <TableHeaderCell
                                        :header="leftLeafHeader"
                                        :is-first="leftLeafHeader.id === firstLeafHeaderId"
                                        :is-menu-hidden="isColumnMenuHidden"
                                        :is-resize-hidden="columnResizeIsHidden"
                                        :is-selected="leftLeafHeader.column.id === selectedColumnId"
                                        :is-tabbed="isHeaderTabbed"
                                        @fit-width="handleFitColumn(leftLeafHeader.column.id)"
                                        @focus-by-keyboard="scrollColumnIntoView(leftLeafHeader.column.id)"
                                    >
                                        <template v-if="$slots['header-detail']" #detail><slot name="header-detail" :column-id="leftLeafHeader.column.id" /></template>
                                        <template v-if="$slots['header-label-end']" #label-end><slot name="header-label-end" :column-id="leftLeafHeader.column.id" /></template>
                                        <template v-if="$slots['header-label-start']" #label-start
                                            ><slot name="header-label-start" :column-id="leftLeafHeader.column.id"
                                        /></template>
                                        <template v-if="$slots['header-label']" #label><slot name="header-label" :column-id="leftLeafHeader.column.id" /></template>
                                    </TableHeaderCell>
                                </div>

                                <!-- Center headers: flat when below threshold, virtualised when above -->
                                <template v-if="!columnVirtualisationIsRequired">
                                    <div
                                        v-for="centerLeafHeader in centerLeafHeaders"
                                        :key="centerLeafHeader.id"
                                        class="relative h-full shrink-0"
                                        :class="constructHeaderClass(centerLeafHeader.column.id)"
                                        role="columnheader"
                                        :style="{ width: centerLeafHeader.column.getSize() + 'px' }"
                                    >
                                        <TableHeaderCell
                                            :header="centerLeafHeader"
                                            :is-first="centerLeafHeader.id === firstLeafHeaderId"
                                            :is-menu-hidden="isColumnMenuHidden"
                                            :is-resize-hidden="columnResizeIsHidden"
                                            :is-selected="centerLeafHeader.column.id === selectedColumnId"
                                            :is-tabbed="isHeaderTabbed"
                                            @fit-width="handleFitColumn(centerLeafHeader.column.id)"
                                            @focus-by-keyboard="scrollColumnIntoView(centerLeafHeader.column.id)"
                                        >
                                            <template v-if="$slots['header-detail']" #detail><slot name="header-detail" :column-id="centerLeafHeader.column.id" /></template>
                                            <template v-if="$slots['header-label-end']" #label-end
                                                ><slot name="header-label-end" :column-id="centerLeafHeader.column.id"
                                            /></template>
                                            <template v-if="$slots['header-label-start']" #label-start
                                                ><slot name="header-label-start" :column-id="centerLeafHeader.column.id"
                                            /></template>
                                            <template v-if="$slots['header-label']" #label><slot name="header-label" :column-id="centerLeafHeader.column.id" /></template>
                                        </TableHeaderCell>
                                    </div>
                                </template>

                                <div v-else class="relative shrink-0" :style="{ width: totalCenterWidth + 'px' }">
                                    <div
                                        v-for="virtualColumn in virtualColumns"
                                        :key="virtualColumn.index"
                                        class="absolute top-0 h-full"
                                        :class="constructHeaderClass(centerLeafHeaders[virtualColumn.index]!.column.id)"
                                        role="columnheader"
                                        :style="{ left: virtualColumn.start + 'px', width: virtualColumn.size + 'px' }"
                                    >
                                        <TableHeaderCell
                                            :header="centerLeafHeaders[virtualColumn.index]!"
                                            :is-menu-hidden="isColumnMenuHidden"
                                            :is-resize-hidden="columnResizeIsHidden"
                                            :is-selected="centerLeafHeaders[virtualColumn.index]!.column.id === selectedColumnId"
                                            :is-tabbed="isHeaderTabbed"
                                            @fit-width="handleFitColumn(centerLeafHeaders[virtualColumn.index]!.column.id)"
                                            @focus-by-keyboard="scrollColumnIntoView(centerLeafHeaders[virtualColumn.index]!.column.id)"
                                        >
                                            <template v-if="$slots['header-detail']" #detail
                                                ><slot name="header-detail" :column-id="centerLeafHeaders[virtualColumn.index]!.column.id"
                                            /></template>
                                            <template v-if="$slots['header-label-end']" #label-end
                                                ><slot name="header-label-end" :column-id="centerLeafHeaders[virtualColumn.index]!.column.id"
                                            /></template>
                                            <template v-if="$slots['header-label-start']" #label-start
                                                ><slot name="header-label-start" :column-id="centerLeafHeaders[virtualColumn.index]!.column.id"
                                            /></template>
                                            <template v-if="$slots['header-label']" #label
                                                ><slot name="header-label" :column-id="centerLeafHeaders[virtualColumn.index]!.column.id"
                                            /></template>
                                        </TableHeaderCell>
                                    </div>
                                </div>

                                <!-- Right pinned headers -->
                                <div
                                    v-for="rightLeafHeader in rightLeafHeaders"
                                    :key="rightLeafHeader.id"
                                    class="sticky shrink-0 border-l border-boundary"
                                    :class="[headerBackgroundClass, constructHeaderClass(rightLeafHeader.column.id)]"
                                    role="columnheader"
                                    :style="{ right: rightLeafHeader.column.getAfter('end') + 'px', width: rightLeafHeader.column.getSize() + 'px', zIndex: 2 }"
                                >
                                    <TableHeaderCell
                                        :header="rightLeafHeader"
                                        :is-menu-hidden="isColumnMenuHidden"
                                        :is-resize-hidden="columnResizeIsHidden"
                                        :is-selected="rightLeafHeader.column.id === selectedColumnId"
                                        :is-tabbed="isHeaderTabbed"
                                        @fit-width="handleFitColumn(rightLeafHeader.column.id)"
                                        @focus-by-keyboard="scrollColumnIntoView(rightLeafHeader.column.id)"
                                    >
                                        <template v-if="$slots['header-detail']" #detail><slot name="header-detail" :column-id="rightLeafHeader.column.id" /></template>
                                        <template v-if="$slots['header-label-end']" #label-end><slot name="header-label-end" :column-id="rightLeafHeader.column.id" /></template>
                                        <template v-if="$slots['header-label-start']" #label-start
                                            ><slot name="header-label-start" :column-id="rightLeafHeader.column.id"
                                        /></template>
                                        <template v-if="$slots['header-label']" #label><slot name="header-label" :column-id="rightLeafHeader.column.id" /></template>
                                    </TableHeaderCell>
                                </div>

                                <div v-if="!isCollapsedToPinned" class="shrink-0" :style="{ width: END_INSET_PX + 'px' }" />
                            </div>
                        </div>

                        <!-- Virtual rows spacer -->
                        <div class="relative" role="rowgroup" :style="{ height: totalSize + 'px' }">
                            <div
                                v-for="(vRow, i) in virtualRows"
                                :key="vRow.index"
                                class="group absolute top-0 flex border-b border-boundary bg-surface"
                                role="row"
                                :style="{ transform: `translateY(${vRow.start}px)`, height: vRow.size + 'px', minWidth: contentMinWidth, width: '100%' }"
                            >
                                <div class="shrink-0" :style="{ width: EDGE_INSET_PX + 'px' }" />

                                <!-- Left pinned cells -->
                                <TableCell
                                    v-for="leftLeafHeader in leftLeafHeaders"
                                    :key="leftLeafHeader.id"
                                    :value="visibleRowData[i]?.[leftLeafHeader.column.id]"
                                    :loading="visibleRowData[i] === undefined"
                                    class="sticky bg-surface group-hover:bg-card"
                                    :class="[
                                        isCollapsedToPinned ? 'min-w-0 flex-1' : 'shrink-0 border-r border-boundary',
                                        { 'state-selected': vRow.index === selectedRowIndex },
                                        constructCellClass?.(leftLeafHeader.column.id, vRow.index)
                                    ]"
                                    :title="constructCellTitle?.(leftLeafHeader.column.id, vRow.index)"
                                    :style="{
                                        left: leftLeafHeader.column.getStart('start') + 'px',
                                        width: isCollapsedToPinned ? undefined : leftLeafHeader.column.getSize() + 'px',
                                        zIndex: 1
                                    }"
                                >
                                    <template v-if="$slots['pinned-cell']" #value
                                        ><slot
                                            name="pinned-cell"
                                            :column-id="leftLeafHeader.column.id"
                                            :row-index="vRow.index"
                                            :value="visibleRowData[i]?.[leftLeafHeader.column.id]"
                                    /></template>
                                    <template v-else-if="$slots['cell-value']" #value
                                        ><slot
                                            name="cell-value"
                                            :column-id="leftLeafHeader.column.id"
                                            :row-index="vRow.index"
                                            :value="visibleRowData[i]?.[leftLeafHeader.column.id]"
                                    /></template>
                                    <template v-if="$slots['cell-icon']" #icon
                                        ><slot name="cell-icon" :column-id="leftLeafHeader.column.id" :row="visibleRowData[i]" :row-index="vRow.index"
                                    /></template>
                                </TableCell>

                                <!-- Center cells: flat when below threshold, virtualised when above -->
                                <template v-if="!columnVirtualisationIsRequired">
                                    <TableCell
                                        v-for="centerLeafHeader in centerLeafHeaders"
                                        :key="centerLeafHeader.id"
                                        :value="visibleRowData[i]?.[centerLeafHeader.column.id]"
                                        :loading="visibleRowData[i] === undefined"
                                        class="relative shrink-0"
                                        :class="constructCellClass?.(centerLeafHeader.column.id, vRow.index)"
                                        :title="constructCellTitle?.(centerLeafHeader.column.id, vRow.index)"
                                        :style="{ width: centerLeafHeader.column.getSize() + 'px' }"
                                    >
                                        <template v-if="$slots['cell-value']" #value
                                            ><slot
                                                name="cell-value"
                                                :column-id="centerLeafHeader.column.id"
                                                :row-index="vRow.index"
                                                :value="visibleRowData[i]?.[centerLeafHeader.column.id]"
                                        /></template>
                                        <template v-if="$slots['cell-icon']" #icon
                                            ><slot name="cell-icon" :column-id="centerLeafHeader.column.id" :row="visibleRowData[i]" :row-index="vRow.index"
                                        /></template>
                                    </TableCell>
                                </template>

                                <div v-else class="relative shrink-0 group-hover:bg-card" :style="{ width: totalCenterWidth + 'px' }">
                                    <TableCell
                                        v-for="virtualColumn in virtualColumns"
                                        :key="virtualColumn.index"
                                        :value="visibleRowData[i]?.[centerLeafHeaders[virtualColumn.index]!.column.id]"
                                        :loading="visibleRowData[i] === undefined"
                                        class="absolute top-0 h-full"
                                        :class="constructCellClass?.(centerLeafHeaders[virtualColumn.index]!.column.id, vRow.index)"
                                        :title="constructCellTitle?.(centerLeafHeaders[virtualColumn.index]!.column.id, vRow.index)"
                                        :style="{ left: virtualColumn.start + 'px', width: virtualColumn.size + 'px' }"
                                    >
                                        <template v-if="$slots['cell-value']" #value
                                            ><slot
                                                name="cell-value"
                                                :column-id="centerLeafHeaders[virtualColumn.index]!.column.id"
                                                :row-index="vRow.index"
                                                :value="visibleRowData[i]?.[centerLeafHeaders[virtualColumn.index]!.column.id]"
                                        /></template>
                                        <template v-if="$slots['cell-icon']" #icon
                                            ><slot name="cell-icon" :column-id="centerLeafHeaders[virtualColumn.index]!.column.id" :row="visibleRowData[i]" :row-index="vRow.index"
                                        /></template>
                                    </TableCell>
                                </div>

                                <!-- Right pinned cells -->
                                <TableCell
                                    v-for="rightLeafHeader in rightLeafHeaders"
                                    :key="rightLeafHeader.id"
                                    :value="visibleRowData[i]?.[rightLeafHeader.column.id]"
                                    :loading="visibleRowData[i] === undefined"
                                    class="sticky shrink-0 border-l border-boundary bg-surface group-hover:bg-card"
                                    :style="{ right: rightLeafHeader.column.getAfter('end') + 'px', width: rightLeafHeader.column.getSize() + 'px', zIndex: 1 }"
                                >
                                    <template v-if="$slots['cell-value']" #value
                                        ><slot
                                            name="cell-value"
                                            :column-id="rightLeafHeader.column.id"
                                            :row-index="vRow.index"
                                            :value="visibleRowData[i]?.[rightLeafHeader.column.id]"
                                    /></template>
                                    <template v-if="$slots['cell-icon']" #icon
                                        ><slot name="cell-icon" :column-id="rightLeafHeader.column.id" :row="visibleRowData[i]" :row-index="vRow.index"
                                    /></template>
                                </TableCell>

                                <div v-if="!isCollapsedToPinned" class="shrink-0" :style="{ width: END_INSET_PX + 'px' }" />
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Focus Ring ─ Firefox lets the keyboard focus any scrolling area. The scroller's own ring would be hidden
                     under the header and cells it holds, so the ring is drawn here, over them and inside the table's edge. -->
                <div
                    aria-hidden="true"
                    class="pointer-events-none absolute inset-0 z-10 hidden -outline-offset-2 outline-focus-ring peer-focus-visible:block peer-focus-visible:outline-2"
                />

                <!-- Vertical Scroll Thumb ─ Starts below the header, because the header never scrolls out of view. -->
                <ScrollThumb
                    ref="verticalThumb"
                    orientation="vertical"
                    :scroll-element="scrollElement"
                    :cross-inset-end="horizontalThumb?.visible ? SCROLL_THUMB_CROSS_INSET : 0"
                    :inset-start="headerHeight"
                />
                <ScrollThumb
                    ref="horizontalThumb"
                    orientation="horizontal"
                    :scroll-element="scrollElement"
                    :cross-inset-end="verticalThumb?.visible ? SCROLL_THUMB_CROSS_INSET : 0"
                />

                <TableResizeLine :scroll-element="scrollElement" :table="table" />
            </div>
        </div>
    </div>
</template>
