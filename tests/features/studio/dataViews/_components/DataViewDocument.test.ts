// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils';

// ── DPUse Framework
import type { EncodingDetectionConfig } from '@dpuse/dpuse-shared';
import type { ColumnAuditConfig, ConnectionNodeConfig, ContentAuditConfig, ReadingChoiceConfig, ToolConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { DataViewConnection } from '@/features/studio/dataViews/_state/dataViewSummary';
import DataViewDocument from '@/features/studio/dataViews/_components/DataViewDocument.vue';
import type { DataViewLoadTiming } from '@/state/dataViewLoads';
import type { DataViewStoreConfig } from '@/features/studio/dataViews/_state/dataViewStore';
import type { ItemReading } from '@/features/studio/dataViews/_state/dataViewColumns';
import { toolConfigs } from '@/state/configs';
import { COMPLETE_AMOUNT_COLOR_CLASS, PART_AMOUNT_COLOR_CLASS } from '@/features/studio/dataViews/_components/_statusBar';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The document links its heading to the data view's steps, which keep the page's query.
vi.mock('vue-router', () => ({ useRoute: (): object => ({ params: {}, query: { studio: '1' } }) }));

// Only the data views 'loaded', 'loadedWithoutErrors' and 'loadedFromDatabase' have a load, so a test chooses whether
// the Load section has anything to show. A database's records are not parsed, so its load counts no uneven records.
vi.mock('@/features/studio/dataViews/_state/dataViewStore', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    findDataViewLoadTiming: ({ id }: { id: string }): DataViewLoadTiming | undefined => {
        if (id === 'loaded') return LOAD_TIMING;
        if (id === 'loadedWithoutErrors') return { ...LOAD_TIMING, issueCount: 0 };
        return id === 'loadedFromDatabase' ? { ...LOAD_TIMING, invalidFieldLengthCount: undefined } : undefined;
    },
    resolveDataViewStore: (): Pick<DataViewStoreConfig, 'icon' | 'iconDark' | 'label'> => ({ icon: null, iconDark: null, label: 'SQLite' })
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LOAD_TIMING: DataViewLoadTiming = {
    connectorStartDuration: 50,
    conversionDuration: 100,
    duration: 1900,
    invalidFieldLengthCount: 4,
    issueCount: 2,
    issues: [],
    loadedAt: Date.UTC(2026, 10, 28, 12, 0),
    parseDuration: 300,
    recordCount: 20,
    replacementCharacterCount: 5,
    retrieveDuration: 1000,
    sourceStartDuration: 100,
    sourceWaitDuration: 200,
    storeDuration: 500,
    tableDropDuration: 0,
    totalDuration: 2000,
    workerStartDuration: 50
};

// Stands in for the column table, which has its own tests, so a test can read how many rows it was asked for.
const PreviewColumnTableStub = defineComponent({
    props: { rowLimit: { type: Number, default: undefined } },
    setup(properties) {
        return (): ReturnType<typeof h> => h('div', { 'data-row-limit': String(properties.rowLimit) });
    }
});

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const wrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('DataViewDocument', () => {
    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        toolConfigs.value = [];
    });

    it('shows the heading it is given, with the caller’s introduction before the sections and its own sections after them', () => {
        const wrapper = mountDocument({
            properties: { overline: 'Data Views', title: 'Sales' },
            slots: { default: () => h('section', 'Connection section'), intro: () => h('p', 'Description') }
        });
        const text = wrapper.text();

        expect(wrapper.get('h1').text()).toBe('Sales');
        expect(text).toContain('Data Views');
        expect(text.indexOf('Description')).toBeLessThan(text.indexOf('MIME type'));
        expect(text.indexOf('MIME type')).toBeLessThan(text.indexOf('Connection section'));
    });

    it('lists every fact about the file, and says when one is not known', () => {
        const wrapper = mountDocument({ properties: { detectedReadingConfig: { encodingConfidenceLevel: undefined, encodingSourceId: 'utf8Validation' } } });
        const details = readDetails(wrapper, 'Details');

        expect(details).toEqual([
            ['Description', ''],
            ['MIME type', 'text/csv'],
            ['Size', '956 bytes'],
            ['Last modified', 'Unknown']
        ]);
        expect(readDetails(wrapper, 'Format')).toContainEqual(['Encoding', 'utf-8, Auto, valid UTF-8']); // The encoding is how the file is read, not a fact about the file.
    });

    it('says a file with no issues has none, and that an audit’s uncounted lines are unknown', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig() } });

        expect(readDetails(wrapper, 'Audit')).toContainEqual(['Issues', 'None']);
        expect(wrapper.findAll('dd.text-muted').map((value) => value.text())).toContain('None'); // Muted, as a fact that does not apply is.
        expect(readDetails(wrapper, 'Audit')).toEqual(
            expect.arrayContaining([
                ['Lines audited', 'Unknown'],
                ['Empty lines', 'Unknown'],
                ['Uneven record lines', 'Unknown']
            ])
        );
    });

    it('draws each setting’s icon before its value, as the item step’s toolbar does, and none for a setting that does not apply', () => {
        const delimitedWrapper = mountDocument({ properties: { itemReading: buildItemReading({}) } });
        const jsonWrapper = mountDocument({ properties: { itemReading: buildItemReading({ dataFormatId: 'json' }) } });

        expect(readSettingIconRegions(delimitedWrapper)).toEqual(['RecordDelimiterIcon', 'ValueDelimiterIcon', 'HeadersIcon']);
        expect(readSettingIconRegions(jsonWrapper)).toEqual([]);
    });

    it('says the encoding was chosen, or that a chosen one could not be decoded', () => {
        expect(readReading({ readingChoiceConfig: buildReadingChoiceConfig({ encodingId: 'utf-8' }) })).toContainEqual(['Encoding', 'utf-8, Chosen']);
        expect(readReading({ readingChoiceConfig: buildReadingChoiceConfig({ encodingId: 'x-unknown' }) })).toContainEqual([
            'Encoding',
            "x-unknown can't be decoded, so UTF-8 is used"
        ]);
    });

    it('lists the settings a file was read with, in the order of the item step’s toolbar, each found automatically, or the default for the parser, until the user chooses it', () => {
        toolConfigs.value = [
            {
                description: { en: '' },
                icon: '<svg xmlns="http://www.w3.org/2000/svg"/>',
                id: 'csvParser',
                label: { en: 'CSV Parser' },
                parser: { dataFormatIds: ['dtv'] }
            } as unknown as ToolConfig
        ];
        const itemReading = buildItemReading({ parserId: 'csvParser' });

        expect(
            mountDocument({ properties: { itemReading } })
                .findAll('dd')
                .some((value) => value.text().startsWith('CSV Parser') && value.find('img').exists())
        ).toBe(true); // The parser's icon before its name.
        const readingChoiceConfig = buildReadingChoiceConfig({ dataFormatId: 'dtv', hasHeaders: true, parserId: 'csvParser', valueDelimiterId: ',' });

        expect(readReading({ itemReading })).toEqual([
            ['Type', 'Delimited text (CSV, TSV…), Auto'],
            ['Encoding', 'utf-8, Auto'],
            ['Parser', 'CSV Parser, Default'], // No parser is detected, so one the user has not chosen is the format's default.
            ['Record delimiter', 'Newline (LF), Auto'],
            ['Value delimiter', 'Comma, Auto'],
            ['Headers', 'Yes, Auto']
        ]);
        expect(readReading({ itemReading, readingChoiceConfig })).toEqual([
            ['Type', 'Delimited text (CSV, TSV…), Chosen'],
            ['Encoding', 'utf-8, Auto'],
            ['Parser', 'CSV Parser, Chosen'],
            ['Record delimiter', 'Newline (LF), Auto'], // Never chosen, because the toolbar has no setting for it.
            ['Value delimiter', 'Comma, Chosen'],
            ['Headers', 'Yes, Chosen']
        ]);
    });

    it('lists the reader after the parser, as the default until the user chooses one, only for a parser with more than one reader', () => {
        const itemReading = buildItemReading({ parserId: 'dpuse-tool-rust-csv-core-parser' });
        const readingChoiceConfig = buildReadingChoiceConfig({ readerId: 'simdCsv' });

        expect(readReading({ itemReading: buildItemReading({ parserId: 'csvParser' }) }).map(([label]) => label)).not.toContain('Reader');
        expect(readReading({ itemReading }).map(([label]) => label)).toEqual(['Type', 'Encoding', 'Parser', 'Reader', 'Record delimiter', 'Value delimiter', 'Headers']);
        expect(readReading({ itemReading })).toContainEqual(['Reader', 'csv-core, Default']);
        expect(readReading({ itemReading, readingChoiceConfig })).toContainEqual(['Reader', 'simd-csv, Chosen']);
    });

    it('lists the unreadable characters and issues the audit found, after its uneven records', () => {
        const contentAuditConfig = { ...buildContentAuditConfig(), issueCount: 1234, replacementCharacterCount: 3 };
        const details = readDetails(mountDocument({ properties: { contentAuditConfig } }), 'Audit');
        const labels = details.map(([label]) => label);

        expect(details).toEqual(expect.arrayContaining([['Unreadable characters', '3'], ['Issues', '1,234 issues']]));
        expect(labels.slice(labels.indexOf('Uneven record lines'), labels.indexOf('Duration'))).toEqual(['Uneven record lines', 'Unreadable characters', 'Issues']);
        expect(readDetails(mountDocument({ properties: { contentAuditConfig: { ...contentAuditConfig, issueCount: 1 } } }), 'Audit')).toContainEqual(['Issues', '1 issue']);
    });

    it('says an audit’s unreadable characters and issues do not apply to an item no parser reads, such as a table', () => {
        const contentAuditConfig = { ...buildContentAuditConfig(), issueCount: undefined, replacementCharacterCount: undefined };
        const details = readDetails(mountDocument({ properties: { contentAuditConfig } }), 'Audit');

        expect(details).toEqual(expect.arrayContaining([['Unreadable characters', 'Not applicable'], ['Issues', 'Not applicable']]));
    });

    it('reports where a load went and what it found wrong: its uneven records, its unreadable characters and, as errors, the records it could not read', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), dataViewId: 'loaded', isLoaded: true } });

        expect(readDetails(wrapper, 'Load').slice(0, 5)).toEqual([
            ['Store', 'SQLite'],
            ['Records', '20'],
            ['Uneven records', '4'],
            ['Unreadable characters', '5'],
            ['Errors', '2 errors']
        ]);
    });

    it('says a load with no errors has none, muted', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: { ...buildContentAuditConfig(), issueCount: 3 }, dataViewId: 'loadedWithoutErrors', isLoaded: true } });

        expect(readDetails(wrapper, 'Load')).toContainEqual(['Errors', 'None']);
        expect(wrapper.findAll('dd.text-muted').map((value) => value.text())).toContain('None');
    });

    it('says uneven records do not apply to a load from a source that does not parse, such as a database', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), dataViewId: 'loadedFromDatabase', isLoaded: true } });

        expect(readDetails(wrapper, 'Load')).toContainEqual(['Uneven records', 'Not applicable']);
    });

    it('lists every encoding detected under the encoding used, with how sure detection was, and nothing when none were detected', () => {
        const encodingCandidates = [
            { confidenceLevel: 0.87, id: 'utf-8' as const },
            { confidenceLevel: 0.4, id: 'windows-1252' as const },
            { confidenceLevel: undefined, id: 'iso-8859-1' as const }
        ];
        expect(readReading({ encodingCandidates })).toContainEqual(['Encoding', 'utf-8, AutoDetected: utf-8 (87%), windows-1252 (40%), iso-8859-1']);
        expect(readReading({ encodingCandidates: [{ confidenceLevel: undefined, id: 'cp850' as const }] })).toContainEqual(['Encoding', 'utf-8, AutoDetected: cp850 (Iconv)']); // Only the decoder tool reads 'cp850'.
        expect(readReading({ encodingCandidates: [] })).toContainEqual(['Encoding', 'utf-8, Auto']);
        expect(readReading({})).toContainEqual(['Encoding', 'utf-8, Auto']);
    });

    it('lists only the best few encodings detected, as the item step’s encoding list does', () => {
        const encodingCandidates = ['big5', 'gb18030', 'ibm866', 'cp1125', 'koi8-u', 'ibm855'].map((id) => ({ confidenceLevel: 0.01, id }) as EncodingDetectionConfig);

        expect(readReading({ encodingCandidates })).toContainEqual(['Encoding', 'utf-8, AutoDetected: big5 (1%), gb18030 (1%), ibm866 (1%), cp1125 (1%, Iconv), koi8-u (1%)']);
    });

    it('says the encoding used is the highest the browser decodes, and which of those detected cannot be decoded', () => {
        const encodingCandidates = [
            { confidenceLevel: 0.31, id: 'cp500' as const },
            { confidenceLevel: 0.3, id: 'cp850' as const },
            { confidenceLevel: 0.29, id: 'macroman' as const }
        ];
        const wrapper = mountDocument({
            properties: {
                detectedReadingConfig: { encodingConfidenceLevel: 0.29, encodingSourceId: 'detection' },
                encodingCandidates,
                itemReading: buildItemReading({ encodingId: 'macroman' })
            }
        });

        expect(readDetails(wrapper, 'Format')).toContainEqual([
            'Encoding',
            "macroman, Auto, 29% confidence, highest the browser decodesDetected: cp500 (31%, can't be decoded), cp850 (30%, Iconv), macroman (29%)"
        ]);
    });

    it('says an encoding the browser does not decode is the highest that can be decoded, when one above it cannot be', () => {
        const wrapper = mountDocument({
            properties: {
                detectedReadingConfig: { encodingConfidenceLevel: 0.3, encodingSourceId: 'detection' },
                encodingCandidates: [
                    { confidenceLevel: 0.31, id: 'cp500' as const },
                    { confidenceLevel: 0.3, id: 'cp850' as const }
                ],
                itemReading: buildItemReading({ encodingId: 'cp850' })
            }
        });

        expect(readDetails(wrapper, 'Format')).toContainEqual([
            'Encoding',
            "cp850, Auto, 30% confidence, highest that can be decodedDetected: cp500 (31%, can't be decoded), cp850 (30%, Iconv)"
        ]);
    });

    it('says a table’s file type does not apply, muted, and that read settings do not apply', () => {
        const wrapper = mountDocument({ properties: { dataViewConnection: buildDataViewConnection({ itemTypeId: 'table', itemTypeLabel: 'Table' }) } });

        expect(findSectionTitles(wrapper)).toContain('Table');
        expect(readDetails(wrapper, 'Details')).toEqual([
            ['Description', ''],
            ['MIME type', 'Not applicable'],
            ['Size', '956 bytes'],
            ['Last modified', 'Unknown']
        ]);
        expect(wrapper.findAll('dd.text-muted').map((value) => value.text())).toEqual(['Not applicable']); // The file type.
        expect(readPartNote(wrapper, 'Format')).toBe('Not applicable');
    });

    it('describes an item as its connector does, and otherwise by a title that says more than its name', () => {
        const describedNodeConfig = buildConnectionNodeConfig({ description: 'The offices.', extension: undefined, label: 'Gross domestic product', name: 'GDP' });

        expect(readDetails(mountDocument({ properties: { connectionNodeConfig: describedNodeConfig } }), 'Details')[0]).toEqual(['Description', 'The offices.']);
    });

    it('describes an item whose title says more than its name', () => {
        const connectionNodeConfig = buildConnectionNodeConfig({ extension: undefined, label: 'Gross domestic product', name: 'GDP' });

        expect(readDetails(mountDocument({ properties: { connectionNodeConfig } }), 'Details')[0]).toEqual(['Description', 'Gross domestic product']);
    });

    it('keeps the item’s heading and says what is still to choose when there is no item', () => {
        const wrapper = mountDocument({ properties: { connectionNodeConfig: undefined, itemReading: undefined } });

        expect(findSectionTitles(wrapper)).toEqual(['File']);
        expect(wrapper.text()).toContain('No file selected yet.');
    });

    it('shows the first 10 columns until the user asks for all of them', async () => {
        const columnConfigs = Array.from({ length: 12 }, (_value, index) => buildColumn(`Column ${String(index + 1)}`));
        const wrapper = mountDocument({ properties: { itemReading: buildItemReading({ columnConfigs }) } });
        const toggle = wrapper.get('button[aria-expanded]');

        expect(wrapper.get('[data-row-limit]').attributes('data-row-limit')).toBe('10');
        expect(toggle.text()).toBe('Show all 12 columns');

        await toggle.trigger('click');

        expect(wrapper.get('[data-row-limit]').attributes('data-row-limit')).toBe('undefined');
        expect(toggle.text()).toBe('Show fewer columns');
    });

    it('puts the description above the connection, folder, item and store lines', () => {
        const wrapper = mountDocument({ slots: { description: () => h('p', 'What it is for') } });
        const text = wrapper.text();

        expect(text.indexOf('What it is for')).toBeLessThan(text.indexOf('Files'));
        expect(text.indexOf('What it is for')).toBeGreaterThan(text.indexOf('Summary'));
    });

    it('wraps the connection, folder, item and store lines rather than cutting them short, as a card does', () => {
        const source = mountDocument().get('[data-region="DataViewSource"]');

        expect(source.findAll('.truncate')).toHaveLength(0);
        expect(source.findAll('.wrap-break-word').length).toBeGreaterThan(0);
    });

    it('ends the connection, item and store lines in links to the steps that change them, named for screen readers', () => {
        expect(readHeadingLinks(mountDocument())).toEqual([
            ['Change the connection in step 1', { name: 'connection', params: { dataViewId: 'dataView' }, query: { studio: '1' } }],
            ['Change the item in step 2', { name: 'item', params: { dataViewId: 'dataView' }, query: { studio: '1' } }],
            ['Explore the records in step 3', { name: 'data', params: { dataViewId: 'dataView' }, query: { studio: '1' } }]
        ]);
    });

    it('disables the link to the step it is shown on, and to a step that cannot be opened yet, and never hides one', () => {
        const onItemStep = mountDocument({ properties: { currentStepId: 'item' } });
        const beforeAnyItem = mountDocument({ properties: { connectionNodeConfig: undefined, itemReading: undefined } });
        const beforeAnyConnection = mountDocument({ properties: { connectionId: undefined, connectionNodeConfig: undefined, itemReading: undefined } });

        expect(readDisabledHeadingLinks(onItemStep)).toEqual(['Change the item in step 2']);
        expect(readHeadingLinks(onItemStep).map(([label]) => label)).toEqual(['Change the connection in step 1', 'Explore the records in step 3']);
        expect(readDisabledHeadingLinks(beforeAnyItem)).toEqual(['Explore the records in step 3']);
        expect(readHeadingLinks(beforeAnyItem).map(([label]) => label)).toEqual(['Change the connection in step 1', 'Choose the item in step 2']);
        expect(readDisabledHeadingLinks(beforeAnyConnection)).toEqual(['Choose the item in step 2', 'Explore the records in step 3']);
    });

    it('names the store, and says when the records are not loaded yet', () => {
        expect(readStoreLine(mountDocument())).toBe('SQLite (not loaded yet)Explore Data3');
        expect(readStoreLine(mountDocument({ properties: { isLoaded: true } }))).toBe('SQLiteExplore Data3');
    });

    it('has no way to show more columns when every column fits', () => {
        expect(mountDocument().find('button[aria-expanded]').exists()).toBe(false);
    });

    it('leaves derived columns out of the count of columns', () => {
        const itemColumnConfigs = Array.from({ length: 10 }, (_value, index) => buildColumn(`Column ${String(index + 1)}`));
        const columnConfigs = [...itemColumnConfigs, { ...buildColumn('Column 1 unit'), derivedFromColumnIndex: 0 }];

        expect(
            mountDocument({ properties: { itemReading: buildItemReading({ columnConfigs }) } })
                .find('button[aria-expanded]')
                .exists()
        ).toBe(false);
    });

    it('puts the item section after the columns, with its details, how it is read, its audit and load as parts in that order', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), dataViewId: 'loaded', isLoaded: true } });

        expect(findSectionTitles(wrapper)).toEqual(['Columns', 'File']);
        expect(findPartTitles(wrapper)).toEqual(['Details', 'Format', 'Audit', 'Load']);
    });

    it('says a data view not loaded yet has not been loaded', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig() } });

        expect(findPartTitles(wrapper)).toEqual(['Details', 'Format', 'Audit', 'Load']);
        expect(readPartNote(wrapper, 'Load')).toBe('Not loaded yet');
    });

    it('says a data view whose last load is out of date has not been loaded', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), dataViewId: 'loaded', isLoaded: false } });

        expect(readPartNote(wrapper, 'Load')).toBe('Not loaded yet');
    });

    it('shows the audit and the last load once there are some', () => {
        const contentAuditConfig = buildContentAuditConfig();
        const wrapper = mountDocument({ properties: { contentAuditConfig, dataViewId: 'loaded', isLoaded: true } });
        expect(readDetails(wrapper, 'Audit')).toEqual(
            expect.arrayContaining([
                ['Size audited', '956 bytes (100%)'],
                ['Record lines', '20']
            ])
        );
        expect(readDetails(wrapper, 'Load')).toEqual(expect.arrayContaining([['Records', '20'], ['Duration', '2.00 sec']]));
        expect(readDetails(wrapper, 'Load').at(-1)?.[0]).toBe('Last loaded');
    });

    it('lists the parts of a load’s time in a legend under its duration, not as rows of their own', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), dataViewId: 'loaded', isLoaded: true } });

        expect(readDurationLegend(wrapper, 'Load').map(([label]) => label)).toEqual(['Starting', 'Waiting for data', 'Parsing', 'Converting values', 'Storing', 'Other']);
        expect(readDetails(wrapper, 'Load').map(([label]) => label)).not.toContain('Parsing');
    });

    it('indents the kinds of line under the lines audited, and lists the parts of an audit’s time in a legend under its duration', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig() } });
        const part = wrapper.findAll('h3').find((heading) => heading.text() === 'Audit')?.element.parentElement;
        const indentedLabels = [...(part?.querySelectorAll('dt.pl-4') ?? [])].map((term) => term.textContent.trim());

        expect(indentedLabels).toEqual(['Header lines', 'Empty lines', 'Comment lines', 'Record lines']);
        expect(readDurationLegend(wrapper, 'Audit').map(([label]) => label)).toEqual(['Starting', 'Waiting for data', 'Parsing', 'Auditing values', 'Other']);
    });

    it('draws a bar of a duration’s parts under it, each part in the colour of its dot in the legend', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), dataViewId: 'loaded', isLoaded: true } });
        const part = wrapper.findAll('h3').find((heading) => heading.text() === 'Load')?.element.parentElement;
        const durationValue = [...(part?.querySelectorAll('dt') ?? [])].find((term) => term.textContent.trim() === 'Duration')?.nextElementSibling;
        const barColours = [...(durationValue?.querySelectorAll(':scope [data-region="SegmentBar"] > span') ?? [])].map((segment) =>
            segment.className.split(' ').find((name) => name.startsWith('bg-'))
        );
        const markColours = [...(durationValue?.querySelectorAll(':scope li > span[aria-hidden="true"]') ?? [])].map((mark) =>
            mark.className.split(' ').find((name) => name.startsWith('bg-'))
        );

        expect(barColours).toEqual(['bg-series-6', 'bg-series-1', 'bg-series-2', 'bg-series-3', 'bg-series-4', 'bg-subtle']);
        expect(markColours).toEqual(barColours);
    });

    it('draws no bar for a duration none of whose parts was timed', () => {
        const wrapper = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig() } });

        expect(findAuditDetailBarSegments(wrapper, 'Duration')).toBeUndefined();
    });

    it('draws a bar under the size audited, green for a whole item and blue for part of it', () => {
        const wholeAudit = mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig() } });
        const partAudit = mountDocument({ properties: { contentAuditConfig: { ...buildContentAuditConfig(), byteCount: 239, isComplete: false } } });

        expect(findAuditDetailBarSegments(wholeAudit, 'Size audited')).toEqual([{ colour: COMPLETE_AMOUNT_COLOR_CLASS, share: '956' }]);
        expect(findAuditDetailBarSegments(partAudit, 'Size audited')).toEqual([
            { colour: PART_AMOUNT_COLOR_CLASS, share: '239' },
            { colour: 'bg-separator/50', share: '717' }
        ]);
    });

    it('draws no bar under the size audited of an item whose size is not known', () => {
        const wrapper = mountDocument({
            properties: { connectionNodeConfig: { ...buildConnectionNodeConfig({}), size: undefined }, contentAuditConfig: buildContentAuditConfig() }
        });

        expect(findAuditDetailBarSegments(wrapper, 'Size audited')).toBeUndefined();
    });

    it('shows a part of an audit’s time that was not timed apart as zero, and the ones that were as timed', () => {
        const firstAudit = readDurationLegend(mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig() } }), 'Audit');
        const timedAudit = readDurationLegend(mountDocument({ properties: { contentAuditConfig: { ...buildContentAuditConfig(), sourceWaitDuration: 30 } } }), 'Audit');

        expect(firstAudit).toContainEqual(['Waiting for data', '0.00 sec']);
        expect(timedAudit).toContainEqual(['Waiting for data', '0.03 sec']);
    });

    it('lists the lines audited, then each kind of line under them, the record lines last', () => {
        const contentAuditConfig = { ...buildContentAuditConfig(), commentLineCount: 0, emptyLineCount: 1, invalidFieldLengthCount: 0, lineCount: 22 };
        const withHeader = readDetails(mountDocument({ properties: { contentAuditConfig } }), 'Audit');
        const withoutHeader = readDetails(mountDocument({ properties: { contentAuditConfig, itemReading: buildItemReading({ hasHeaders: false }) } }), 'Audit');

        expect(withHeader.slice(1, 7)).toEqual([
            ['Lines audited', '22'],
            ['Header lines', '1'],
            ['Empty lines', '1'],
            ['Comment lines', '0'],
            ['Record lines', '20'],
            ['Uneven record lines', '0']
        ]);
        expect(withoutHeader).toContainEqual(['Header lines', '0']);
    });

    it('says the header line count does not apply to a format that has no header line', () => {
        const itemReading = buildItemReading({ dataFormatId: 'json' });
        const details = readDetails(mountDocument({ properties: { contentAuditConfig: buildContentAuditConfig(), itemReading } }), 'Audit');

        expect(details).toContainEqual(['Header lines', 'Not applicable']);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The colour and share of each segment of the bar under a detail's value in the Audit part, or undefined when it has
// no bar.
function findAuditDetailBarSegments(wrapper: VueWrapper, detailLabel: string): { colour: string | undefined; share: string }[] | undefined {
    const part = wrapper.findAll('h3').find((heading) => heading.text() === 'Audit')?.element.parentElement;
    const value = [...(part?.querySelectorAll('dt') ?? [])].find((term) => term.textContent.trim() === detailLabel)?.nextElementSibling;
    const bar = value?.querySelector('[data-region="SegmentBar"]');
    if (bar == null) return;
    return [...bar.querySelectorAll<HTMLElement>(':scope > span')].map((segment) => ({
        colour: segment.className.split(' ').find((name) => name.startsWith('bg-')),
        share: segment.style.flexGrow
    }));
}

function mountDocument({
    properties = {},
    slots = {}
}: { properties?: Partial<InstanceType<typeof DataViewDocument>['$props']>; slots?: Record<string, () => ReturnType<typeof h>> } = {}): VueWrapper {
    const wrapper = mount(DataViewDocument, {
        global: { stubs: { PreviewColumnTable: PreviewColumnTableStub, RouterLink: RouterLinkStub } },
        props: {
            connectionId: 'connection',
            connectionNodeConfig: buildConnectionNodeConfig({}),
            dataViewConnection: buildDataViewConnection({}),
            dataViewId: 'dataView',
            itemReading: buildItemReading({}),
            title: 'Summary',
            ...properties
        },
        slots
    });
    wrappers.push(wrapper);
    return wrapper;
}

// The names screen readers hear for the disabled links in the heading's lines.
function readDisabledHeadingLinks(wrapper: VueWrapper): (string | undefined)[] {
    return wrapper
        .getComponent({ name: 'DataViewSource' })
        .findAll('[aria-disabled="true"]')
        .map((link) => link.attributes('aria-label'));
}

// Each link in the heading's lines, as the name screen readers hear and where it goes.
function readHeadingLinks(wrapper: VueWrapper): [string, unknown][] {
    return wrapper
        .getComponent({ name: 'DataViewSource' })
        .findAllComponents(RouterLinkStub)
        .map((link) => [link.attributes('aria-label') ?? '', link.props('to')]);
}

// The rows of the Format part of a document mounted with the given properties.
function readReading(properties: object): string[][] {
    return readDetails(mountDocument({ properties }), 'Format');
}

// The heading's last line, which names the store.
function readStoreLine(wrapper: VueWrapper): string {
    return wrapper.getComponent({ name: 'DataViewSource' }).findAll(':scope > div').at(-1)?.text() ?? '';
}

function findSectionTitles(wrapper: VueWrapper): string[] {
    return wrapper.findAll('h2').map((heading) => heading.text());
}

// Each row of the named part's list, as its label and value.
// The delimiters' and headers' icons, which have no image of their own to find them by.
function readSettingIconRegions(wrapper: VueWrapper): (string | undefined)[] {
    return wrapper.findAll('[data-region$="DelimiterIcon"], [data-region="HeadersIcon"]').map((icon) => icon.attributes('data-region'));
}

function readDetails(wrapper: VueWrapper, partTitle: string): string[][] {
    const part = wrapper.findAll('h3').find((heading) => heading.text() === partTitle)?.element.parentElement;
    if (!part) throw new Error(`No '${partTitle}' part.`);
    const labels = [...part.querySelectorAll('dt')].map((term) => term.textContent.trim());
    const values = [...part.querySelectorAll('dd')].map((definition) => {
        const shownDefinition = definition.cloneNode(true) as HTMLElement;
        for (const hiddenElement of shownDefinition.querySelectorAll('[aria-hidden="true"]')) hiddenElement.remove(); // A value's icon, which screen readers skip, as a delimiter's mark.
        return [...shownDefinition.childNodes]
            .filter((node) => node.nodeType !== Node.COMMENT_NODE && node.nodeName !== 'UL') // A duration's legend is read by 'readDurationLegend'.
            .map((node) => node.textContent)
            .join('')
            .trim();
    });
    return labels.map((label, index) => [label, values[index] ?? '']);
}

// The name and time of each part in the legend under a part's duration.
function readDurationLegend(wrapper: VueWrapper, partTitle: string): string[][] {
    const part = wrapper.findAll('h3').find((heading) => heading.text() === partTitle)?.element.parentElement;
    if (!part) throw new Error(`No '${partTitle}' part.`);
    return [...part.querySelectorAll(':scope dd li')].map((item) => [...item.querySelectorAll(':scope > span:not([aria-hidden])')].map((text) => text.textContent.trim()));
}

// The note a part shows in place of its facts, such as 'Not loaded yet'.
function readPartNote(wrapper: VueWrapper, partTitle: string): string | undefined {
    const part = wrapper.findAll('h3').find((heading) => heading.text() === partTitle)?.element.parentElement;
    if (!part) throw new Error(`No '${partTitle}' part.`);
    return part.querySelector('p')?.textContent.trim();
}

// The headings of the item section's parts, such as its details and its parse.
function findPartTitles(wrapper: VueWrapper): string[] {
    return wrapper.findAll('h3').map((heading) => heading.text());
}

function buildConnectionNodeConfig(overrides: Partial<ConnectionNodeConfig>): ConnectionNodeConfig {
    return {
        childCount: undefined,
        description: '',
        extension: 'csv',
        folderPath: '/Samples',
        icon: null,
        iconDark: null,
        id: '/Samples/people.csv',
        label: 'people.csv',
        lastModifiedAt: undefined,
        mimeType: 'text/csv',
        name: 'people',
        size: 956,
        typeId: 'object',
        ...overrides
    };
}

function buildDataViewConnection(overrides: Partial<DataViewConnection>): DataViewConnection {
    return {
        categoryLabel: 'File Store',
        connectorId: 'fileStore',
        connectorLabel: 'File Store',
        itemTypeId: 'file',
        itemTypeLabel: 'File',
        label: 'Files',
        status: undefined,
        version: '1.0.0',
        ...overrides
    };
}

function buildItemReading(overrides: Partial<ItemReading>): ItemReading {
    return {
        columnConfigs: [buildColumn('id')],
        dataFormatId: 'dtv',
        encodingConfidenceLevel: undefined,
        encodingId: 'utf-8',
        fileType: undefined,
        hasHeaders: true,
        issues: [],
        parsedRecords: [],
        parserId: undefined,
        recordDelimiterId: '\n',
        size: 956,
        text: undefined,
        valueDelimiterId: ',',
        ...overrides
    };
}

function buildReadingChoiceConfig(overrides: Partial<ReadingChoiceConfig>): ReadingChoiceConfig {
    return { dataFormatId: undefined, encodingId: undefined, hasHeaders: undefined, parserId: undefined, valueDelimiterId: undefined, ...overrides };
}

function buildColumn(label: string): ColumnAuditConfig {
    return { dataSubtypeId: undefined, dataTypeId: 'string', label: { en: label } } as ColumnAuditConfig;
}

function buildContentAuditConfig(): ContentAuditConfig {
    return {
        asAt: Date.UTC(2026, 10, 27),
        byteCount: 956,
        columns: [],
        commentLineCount: undefined,
        duration: 300,
        emptyLineCount: undefined,
        invalidFieldLengthCount: undefined,
        isComplete: true,
        issueCount: 0,
        issues: [],
        lineCount: undefined,
        recordCount: 20,
        replacementCharacterCount: 0,
        sourceWaitDuration: undefined
    };
}
