// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import type { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import DataAppsPanel from '@/features/studio/dataApps/DataAppsPanel.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('DataAppsPanel', () => {
    it('leaves the test error for the app’s own error handler to report', async () => {
        const errorHandler = vi.fn<(error: unknown) => void>();
        const wrapper = mount(DataAppsPanel, { global: { config: { errorHandler } } });

        const button = wrapper.findAll('button').find((candidate) => candidate.text() === 'Generate test error');
        await button?.trigger('click');

        expect(errorHandler).toHaveBeenCalledOnce();
        expect((errorHandler.mock.calls[0]?.[0] as AppError).locator).toBe('dpuse-app.DataAppsPanel.handleGenerateTestError');
    });
});
