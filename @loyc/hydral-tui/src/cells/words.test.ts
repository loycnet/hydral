// @vitest-environment node
import { expect, test } from 'vitest';

import { CellBuffer } from './buffer.js';
import { findWordEdge, findWordEnd, findWordStart } from './words.js';
import { splitGraphemes } from './width.js';

test('words are letters, digits and "_", with their combining marks', () => {
    const text = splitGraphemes('un café_2, ok');
    expect(text.length).toBe(13);
    expect([findWordEnd(text, 3), findWordEnd(text, 9), findWordStart(text, 9), findWordStart(text, 11)])
        .toEqual([9, 13, 3, 3]);
    // The accent of the second "e" is a separate code point, but part of the same grapheme
    const decomposed = splitGraphemes('cafe\u0301 au');
    expect([findWordEnd(decomposed, 0), findWordStart(decomposed, 4)]).toEqual([4, 0]);
});

test('Regression_2026_12_WordPrefix: a prepended format character stays with its word', () => {
    const text = splitGraphemes('\u0600123 abc');
    expect(text.slice(0, 3)).toEqual(['\u06001', '2', '3']);
    expect([findWordStart(text, 3), findWordEnd(text, 0)]).toEqual([0, 3]);
    const buffer = new CellBuffer(8, 1);
    buffer.writeText(0, 0, text.join(''), { fg: 0, attrs: 0 }, { x: 0, y: 0, width: 8, height: 1 });
    expect([findWordEdge(buffer, 1, 0, -1), findWordEdge(buffer, 0, 0, 1)]).toEqual([0, 2]);
});
