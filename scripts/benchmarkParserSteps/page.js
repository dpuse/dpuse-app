// Keeps one worker for the tool being timed, as the app runs every tool in the engine's worker, and passes each request
// to it.

// Lets the page name its own worker script under Trusted Types. Scripts built from text stay blocked.
globalThis.trustedTypes?.createPolicy('default', { createScriptURL: (url) => url });

const state = { lastId: 0, worker: undefined };
const pending = new Map();

// eslint-disable-next-line unicorn/no-global-object-property-assignment -- 'index.ts' calls the harness by this name.
globalThis.harness = {
    start() {
        state.worker?.terminate();
        // eslint-disable-next-line n/no-unsupported-features/node-builtins -- A browser page, where 'Worker' is not experimental.
        state.worker = new Worker('/worker.js', { type: 'module' });
        state.worker.addEventListener('message', ({ data }) => {
            const { resolve, reject } = pending.get(data.id);
            pending.delete(data.id);
            if (data.error === undefined) resolve(data.result);
            else reject(new Error(data.error));
        });
    },
    call(method, ...parameters) {
        return new Promise((resolve, reject) => {
            state.lastId++;
            pending.set(state.lastId, { resolve, reject });
            state.worker.postMessage({ id: state.lastId, method, parameters });
        });
    },
    stop() {
        state.worker?.terminate();
        state.worker = undefined;
    }
};
