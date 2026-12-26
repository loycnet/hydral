import type { CellBuffer } from './buffer.js';

/** Matches a letter, digit or '_' in a grapheme, even after a prepended format character. */
const wordCharacter = /[\p{L}\p{N}_]/u;

/** Finds where Ctrl+Left goes from `index`: the start of the word there or before it. */
export function findWordStart(graphemes: readonly string[], index: number): number {
    let i = index;
    while (i > 0 && !wordCharacter.test(graphemes[i - 1]))
        i--;
    while (i > 0 && wordCharacter.test(graphemes[i - 1]))
        i--;
    return i;
}

/** Finds where Ctrl+Right goes from `index`: the end of the word there or after it. */
export function findWordEnd(graphemes: readonly string[], index: number): number {
    let i = index;
    while (i < graphemes.length && !wordCharacter.test(graphemes[i]))
        i++;
    while (i < graphemes.length && wordCharacter.test(graphemes[i]))
        i++;
    return i;
}

/** Finds the first (`direction` -1) or last (1) cell of the word at a cell in its row: a run of
 *  letters, digits and '_', of spaces, or of one other character repeated. */
export function findWordEdge(buffer: CellBuffer, x: number, y: number, direction: 1 | -1): number {
    const kind = getCharacterKind(buffer, x, y);
    while (buffer.get(x + direction, y) && getCharacterKind(buffer, x + direction, y) === kind)
        x += direction;
    return x;
}

function getCharacterKind(buffer: CellBuffer, x: number, y: number): string {
    // The second half of a wide character belongs to the first
    const ch = buffer.get(x, y)!.ch || buffer.get(x - 1, y)?.ch || ' ';
    return wordCharacter.test(ch) ? 'word' : ch.trim() ? ch : ' ';
}
