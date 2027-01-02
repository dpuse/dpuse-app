// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import type { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import DataAppsPanel from '@/features/studio/dataApps/DataAppsPanel.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('DataAppsPanel', () => {
    it('leaves a new test error each time for the app’s own error handler to report', async () => {
        const errorHandler = vi.fn<(error: unknown) => void>();
        const wrapper = mount(DataAppsPanel, { global: { config: { errorHandler } } });

        const button = wrapper.findAll('button').find((candidate) => candidate.text() === 'Generate test error');
        await button?.trigger('click');
        await button?.trigger('click');

        const locators = errorHandler.mock.calls.map(([error]) => (error as AppError).locator);
        expect(locators).toHaveLength(2);
        expect(new Set(locators).size).toBe(2);
        for (const locator of locators) expect(locator).toMatch(/^dpuse-app\.DataAppsPanel\.handleGenerateTestError\.[\da-f]{8}$/u);
    });
});
