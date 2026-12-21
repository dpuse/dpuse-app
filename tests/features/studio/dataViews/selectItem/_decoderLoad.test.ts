// ── External Dependencies & Registrations
import { describe, expect, it, vi } from 'vitest';

// ── Local Framework
import type * as DecoderLoad from '@/features/studio/dataViews/selectItem/_decoderLoad';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('_decoderLoad', () => {
    it('starts not loaded', async () => {
        const decoderLoad = await loadDecoderLoad();
        expect(decoderLoad.decoderLoadStateId.value).toBe('notLoaded');
    });

    it('is loading while the first read is under way, and loaded once it has finished', async () => {
        const decoderLoad = await loadDecoderLoad();
        const read = constructPendingRead('text');

        const result = decoderLoad.trackDecoderRead(read.start);
        expect(decoderLoad.decoderLoadStateId.value).toBe('loading');

        read.finish();
        await expect(result).resolves.toBe('text');
        expect(decoderLoad.decoderLoadStateId.value).toBe('loaded');
    });

    it('stays loading until every read under way has ended, when the first of them fails', async () => {
        const decoderLoad = await loadDecoderLoad();
        const failingRead = constructPendingRead('first');
        const otherRead = constructPendingRead('second');

        const failingResult = decoderLoad.trackDecoderRead(failingRead.start);
        const otherResult = decoderLoad.trackDecoderRead(otherRead.start);
        failingRead.fail(new Error('The read failed.'));
        await expect(failingResult).rejects.toThrow('The read failed.');
        expect(decoderLoad.decoderLoadStateId.value).toBe('loading');

        otherRead.finish();
        await otherResult;
        expect(decoderLoad.decoderLoadStateId.value).toBe('loaded');
    });

    it('goes back to not loaded when the only read fails', async () => {
        const decoderLoad = await loadDecoderLoad();
        await expect(decoderLoad.trackDecoderRead(() => Promise.reject(new Error('The read failed.')))).rejects.toThrow('The read failed.');

        expect(decoderLoad.decoderLoadStateId.value).toBe('notLoaded');
    });

    it('stays loaded through later reads', async () => {
        const decoderLoad = await loadDecoderLoad();
        await decoderLoad.trackDecoderRead(() => Promise.resolve('first'));
        const read = constructPendingRead('second');

        const result = decoderLoad.trackDecoderRead(read.start);
        expect(decoderLoad.decoderLoadStateId.value).toBe('loaded');

        read.finish();
        await result;
    });

    it('is loaded once a read is recorded as having needed the decoder', async () => {
        const decoderLoad = await loadDecoderLoad();
        decoderLoad.recordDecoderLoaded();

        expect(decoderLoad.decoderLoadStateId.value).toBe('loaded');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A copy of the module of the test's own, because the module keeps its state for the session.
async function loadDecoderLoad(): Promise<typeof DecoderLoad> {
    vi.resetModules();
    return import('@/features/studio/dataViews/selectItem/_decoderLoad');
}

// A read the test ends when it chooses.
function constructPendingRead<TResult>(value: TResult): { fail: (error: Error) => void; finish: () => void; start: () => Promise<TResult> } {
    const { promise, reject, resolve } = Promise.withResolvers<TResult>();
    return {
        fail: reject,
        finish: (): void => {
            resolve(value);
        },
        start: () => promise
    };
}
