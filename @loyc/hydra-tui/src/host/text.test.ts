// @vitest-environment node
import { expect, test } from 'vitest';

import { HostNode } from './nodes.js';
import { layoutText, type TextPiece } from './text.js';

test('Regression_2026_12_9: ellipsis fits even when no grapheme precedes it', () => {
    for (const text of ['abc', '日本']) {
        for (const width of [1, 2]) {
            const lines = layoutText([makePiece(text)], width, true, true);
            expect(lines[0].width).toBeLessThanOrEqual(width);
            expect(lines[0].parts.map(part => part.text).join('')).toBe(width === 1 || text === '日本' ? '…' : 'a…');
        }
    }
});

/** Makes one unstyled paragraph piece for text layout tests. */
function makePiece(text: string): TextPiece {
    return { text, node: new HostNode('text', {}),
             style: { color: undefined, background: undefined, attrs: 0, underlineColor: undefined, opacity: 1, link: undefined } };
}
