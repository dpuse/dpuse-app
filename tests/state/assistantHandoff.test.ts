// ── External Dependencies & Registrations
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

// ── Local Framework
import { buildMemoryRouter } from '~/tests/support/router';
import { askAssistant, assistantReturn, clearAssistantReturn, keepAssistantReturnSelection } from '@/state/assistantHandoff';
import { assistantPaneIsOpen, currentAppPaneId, resetAppPanes, setPaneOpenState } from '@/state/appPanes';
import { pendingAssistantQuestion, restoredSelectionId, returnFromAssistant, takeRestoredSelectionId } from '@/state/assistantHandoff';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('assistantHandoff', () => {
    beforeEach(() => {
        resetAppPanes();
        setPaneOpenState('studio', true);
        clearAssistantReturn();
        pendingAssistantQuestion.value = undefined;
        restoredSelectionId.value = undefined;
    });

    it('closes the dialog, shows the Assistant and holds the question for the chat', async () => {
        const router = await buildMemoryRouter('?dlg=data&keep=1');

        askAssistant(router, 'Explain my results.', 'Interface performance');
        await flushPromises();

        expect(router.currentRoute.value.query).toStrictEqual({ keep: '1' });
        expect(assistantPaneIsOpen.value).toBe(true);
        expect(currentAppPaneId.value).toBe('assistant');
        expect(pendingAssistantQuestion.value).toBe('Explain my results.');
        expect(assistantReturn.value).toStrictEqual({ assistantPaneWasOpen: false, dialogId: 'data', label: 'Interface performance', paneId: 'studio', selectionId: undefined });
    });

    it('keeps no way back when the question comes from a screen that is not a dialog', async () => {
        const router = await buildMemoryRouter();

        askAssistant(router, 'Explain my results.', 'Home');
        await flushPromises();

        expect(assistantPaneIsOpen.value).toBe(true);
        expect(assistantReturn.value).toBeUndefined();
    });

    it('reopens the dialog on what it showed and puts the panes back', async () => {
        const router = await buildMemoryRouter('?dlg=data');
        askAssistant(router, 'Explain my results.', 'Interface performance');
        keepAssistantReturnSelection('performance');
        keepAssistantReturnSelection('overview'); // A dialog opened later is not the one the question came from.
        await flushPromises();

        returnFromAssistant(router);
        await flushPromises();

        expect(router.currentRoute.value.query.dlg).toBe('data');
        expect(assistantPaneIsOpen.value).toBe(false);
        expect(currentAppPaneId.value).toBe('studio');
        expect(assistantReturn.value).toBeUndefined();
        expect(takeRestoredSelectionId()).toBe('performance');
        expect(takeRestoredSelectionId()).toBeUndefined();
    });

    it('leaves the Assistant open on the way back when it was open before the question', async () => {
        setPaneOpenState('assistant', true);
        setPaneOpenState('studio', true);
        const router = await buildMemoryRouter('?dlg=data');
        askAssistant(router, 'Explain my results.', 'Interface performance');
        await flushPromises();

        returnFromAssistant(router);
        await flushPromises();

        expect(assistantPaneIsOpen.value).toBe(true);
        expect(currentAppPaneId.value).toBe('studio');
    });
});
