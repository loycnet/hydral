import { getGraphemeWidth, getTextWidth, splitGraphemes } from './width.js';

// Divides text into rows of a limited number of cells: for a text field (`splitIntoRows`), using
// grapheme indexes, for plain text (`wrapText`) and for paragraphs (`splitAtWidth`).

/** The graphemes from `start` to `end` that a field shows on one row. */
export interface Row {
    start: number;
    end: number;
}

/** Splits text into rows: at newlines, and (if `width` is finite) where a row would be wider. */
export function splitIntoRows(graphemes: readonly string[], width: number): Row[] {
    const rows: Row[] = [];
    let start = 0, used = 0;
    for (let i = 0; i < graphemes.length; i++) {
        if (graphemes[i] === '\n') {
            rows.push({ start, end: i });
            start = i + 1;
            used = 0;
            continue;
        }
        const w = getGraphemeWidth(graphemes[i]);
        if (used + w > width && i > start) {
            rows.push({ start, end: i });
            start = i;
            used = 0;
        }
        used += w;
    }
    rows.push({ start, end: graphemes.length });
    return rows;
}

/** Finds the row of the grapheme at `index`, and its column in cells. */
export function findRowAndColumn(rows: readonly Row[], graphemes: readonly string[], index: number) {
    let row = rows.findIndex(r => index >= r.start && index <= r.end && (index < r.end || r === rows[rows.length - 1]
        || graphemes[r.end] === '\n'));
    if (row < 0)
        row = rows.length - 1;
    let column = 0;
    for (let i = rows[row].start; i < index; i++)
        column += getGraphemeWidth(graphemes[i]);
    return { row, column };
}

/** Finds the grapheme index in a row nearest a column. */
export function findIndexInRow(row: Row, graphemes: readonly string[], column: number): number {
    let used = 0;
    for (let i = row.start; i < row.end; i++) {
        const w = getGraphemeWidth(graphemes[i]);
        if (used + w / 2 > column)
            return i;
        used += w;
    }
    return row.end;
}

/** Gets the graphemes of a row that start at or after `scrollX` cells. */
export function sliceByCells(graphemes: readonly string[], start: number, end: number, scrollX: number) {
    let used = 0, first = start;
    while (first < end && used < scrollX)
        used += getGraphemeWidth(graphemes[first++]);
    return { start: first, end };
}

/** Splits text into lines no wider than `width` cells, at a space where a line has one (which a
 *  line ending there leaves out), else between graphemes. */
export function wrapText(text: string, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.replace(/\t/g, '    ').split(/\r?\n/)) {
        let line = '';
        for (const grapheme of splitGraphemes(paragraph)) {
            if (getTextWidth(line + grapheme) > width) {
                const end = grapheme === ' ' ? line.length : line.lastIndexOf(' ') + 1 || line.length;
                lines.push(line.slice(0, end));
                line = line.slice(end);
                if (grapheme === ' ')
                    continue;
            }
            line += grapheme;
        }
        lines.push(line);
    }
    return lines;
}

/** Splits text after as many graphemes as fit in `width` cells. Wrapping takes at least one
 *  grapheme to make progress; truncation can leave the head empty. */
export function splitAtWidth(text: string, width: number, takeAtLeastOne = true): [string, string] {
    const graphemes = splitGraphemes(text);
    let used = 0, count = 0;
    for (const grapheme of graphemes) {
        const w = getTextWidth(grapheme);
        if (used + w > width && (!takeAtLeastOne || count > 0))
            break;
        used += w;
        count++;
    }
    return [graphemes.slice(0, count).join(''), graphemes.slice(count).join('')];
}
