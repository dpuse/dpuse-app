// ── External Dependencies & Registrations
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import type { AssistantModelConfig } from '@/features/assistant/chat/modelConfigs';
import { useChatSession } from '@/features/assistant/chat/useChatSession';

vi.mock('@tanstack/ai-client', () => ({
    ChatClient: class {
        attach = clientSpies.attach;
        dispose = clientSpies.dispose;
        getStatus = clientSpies.getStatus;
        updateOptions = clientSpies.updateOptions;
        stop = vi.fn();
        sendMessage = clientSpies.sendMessage;

        constructor(options: Record<string, unknown>) {
            constructed.push(options);
        }
    },
    fetchServerSentEvents: buildConnection,
    clientTools: passThroughTools
}));

vi.mock('@/services/auth', () => ({ getSessionToken: (): string | undefined => session.token }));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const clientSpies = { attach: vi.fn(), dispose: vi.fn(), getStatus: vi.fn(() => 'ready'), sendMessage: vi.fn(resolveNothing), updateOptions: vi.fn() };
const connections: unknown[][] = []; // The arguments each connection was built with.
const constructed: Record<string, unknown>[] = []; // The options each client was built with, one entry per client.
const session: { token: string | undefined } = { token: 'session-token' }; // Undefined plays a signed-out user.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('useChatSession', () => {
    beforeEach(() => {
        connections.length = 0;
        constructed.length = 0;
        session.token = 'session-token';
        for (const spy of Object.values(clientSpies)) spy.mockClear();
    });

    // A rebuilt client starts from an empty transcript, so rebuilding on a model change silently discards the
    // conversation. The session has to take the new model in place instead.
    describe('changing model mid-conversation', () => {
        it('updates the live client rather than replacing it', async () => {
            const modelConfig = ref(buildModelConfig('a', 'claude-sonnet-4-6'));
            mountSession(() => modelConfig.value);
            await flushPromises();
            expect(constructed).toHaveLength(1);

            modelConfig.value = buildModelConfig('b', 'claude-opus-4-8');
            await nextTick();

            expect(constructed).toHaveLength(1); // No second client, so the transcript survives.
            expect(clientSpies.dispose).not.toHaveBeenCalled();
            expect(clientSpies.updateOptions).toHaveBeenCalledWith({
                forwardedProps: { providerId: 'anthropic', modelId: 'claude-opus-4-8', options: {}, rag: true }
            });
        });
    });

    // The API answers only a signed-in user, who is known by the session token sent with each request.
    describe('signing in', () => {
        it('sends the session token with every request, read afresh each time', async () => {
            mountSession();
            await flushPromises();
            const buildOptions = connections[0]?.[1] as () => unknown;

            expect(buildOptions()).toEqual({ headers: { Authorization: 'Bearer session-token' } });

            session.token = undefined;
            expect(buildOptions()).toEqual({});
        });

        it('refuses a signed-out send with the reason, before any request', async () => {
            session.token = undefined;
            const chatSession = mountSession();
            await flushPromises();

            await chatSession.sendMessage('Hello');

            expect(clientSpies.sendMessage).not.toHaveBeenCalled();
            expect(chatSession.sendFailure.value).toBe('Sign in to use the assistant.');
        });

        it('gives the same reason when the API refuses the session token', async () => {
            clientSpies.sendMessage.mockRejectedValueOnce(new Error('HTTP error! status: 401 Unauthorized'));
            const chatSession = mountSession();
            await flushPromises();

            await chatSession.sendMessage('Hello');

            expect(chatSession.sendFailure.value).toBe('Sign in to use the assistant.');
        });

        it('keeps the message of any other failure', async () => {
            clientSpies.sendMessage.mockRejectedValueOnce(new Error('The network is down.'));
            const chatSession = mountSession();
            await flushPromises();

            await chatSession.sendMessage('Hello');

            expect(chatSession.sendFailure.value).toBe('The network is down.');
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function resolveNothing(): Promise<void> {
    // A send is not what this spec is about.
}

function buildConnection(...connectionArguments: unknown[]): Record<string, unknown> {
    connections.push(connectionArguments);
    return {};
}

function passThroughTools(...tools: unknown[]): unknown[] {
    return tools;
}

// The composable owns mount and unmount hooks, so it needs a component to live in.
function mountSession(getModelConfig = (): AssistantModelConfig => buildModelConfig('a', 'claude-sonnet-4-6')): ReturnType<typeof useChatSession> {
    const mounted: { chatSession?: ReturnType<typeof useChatSession> } = {};
    const harness = defineComponent({
        setup() {
            mounted.chatSession = useChatSession(getModelConfig);
            return renderNothing;
        }
    });
    mount(harness);
    return assertDefined(mounted.chatSession);
}

function renderNothing(): ReturnType<typeof h> {
    return h('div');
}

function buildModelConfig(id: string, modelId: string): AssistantModelConfig {
    return { id, providerId: 'anthropic', providerLabel: 'Anthropic', modelId, modelLabel: modelId, options: {} };
}
