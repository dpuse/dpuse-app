// Holds the sample file in memory and replays it for every run, so no run waits on the network. Each method runs one
// audit or load through 'pipeline.js' and hands back its step times.

// The file's pieces, the loaded tool and the last audit's columns, which a load reads with.
const state = { audited: undefined, pieces: [], pipeline: undefined, tool: undefined, toolConfigs: [] };

const methods = {
    async prepare(parserId, pieceByteCount) {
        // eslint-disable-next-line import-x/no-unresolved -- Built and served by 'index.ts'.
        state.pipeline = await import('/pipeline.js');
        const toolConfigsResponse = await fetch('/toolConfigs.json');
        state.toolConfigs = await toolConfigsResponse.json();
        const sampleResponse = await fetch('/sample.csv');
        const deliveredPieces = await Array.fromAsync(sampleResponse.body);
        state.pieces = pieceByteCount > 0 ? cutPieces(deliveredPieces, pieceByteCount) : deliveredPieces;
        const loaded = await state.pipeline.loadParserTool(state.toolConfigs, parserId);
        state.tool = loaded.tool;
        const pieceByteCounts = state.pieces.map((piece) => piece.length).toSorted((first, second) => first - second);
        return { loadTime: loaded.loadTime, medianPieceByteCount: pieceByteCounts[Math.floor(pieceByteCounts.length / 2)], pieceCount: pieceByteCounts.length };
    },
    async audit(parserId) {
        state.audited = await state.pipeline.audit(replay(), state.toolConfigs, parserId);
        const { recordCount, steps, toolSteps } = state.audited;
        return { recordCount, steps, toolSteps };
    },
    parseDirect() {
        return state.pipeline.parseDirect(replay(), state.tool);
    },
    auditDirect() {
        return state.pipeline.auditDirect(replay(), state.tool);
    },
    load(parserId, layoutId) {
        return state.pipeline.load(replay(), state.toolConfigs, parserId, state.audited.columns, state.audited.hasHeaders, layoutId);
    },
    loadDirect(layoutId) {
        return state.pipeline.loadDirect(replay(), state.tool, state.audited.columns, state.audited.hasHeaders, layoutId);
    }
};

addEventListener('message', async ({ data }) => {
    try {
        postMessage({ id: data.id, result: await methods[data.method](...data.parameters) });
    } catch (error) {
        postMessage({ error: String(error?.stack ?? error), id: data.id });
    }
});

// The file as a stream that hands over one piece each time it is asked, as a download does.
function replay() {
    let index = 0;
    return new ReadableStream(
        {
            pull(controller) {
                if (index === state.pieces.length) controller.close();
                else controller.enqueue(state.pieces[index++]);
            }
        },
        { highWaterMark: 0 }
    );
}

// The file again in pieces of one size, to see what the size of a piece costs a tool.
function cutPieces(deliveredPieces, pieceByteCount) {
    let byteCount = 0;
    for (const piece of deliveredPieces) byteCount += piece.length;
    const whole = new Uint8Array(byteCount);
    let offset = 0;
    for (const piece of deliveredPieces) {
        whole.set(piece, offset);
        offset += piece.length;
    }
    const pieces = [];
    for (let start = 0; start < whole.length; start += pieceByteCount) pieces.push(whole.slice(start, start + pieceByteCount));
    return pieces;
}
