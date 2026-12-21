import { defaultColor, getColorParameters, type ColorDepth } from '../ansi/colors.js';
import { moveTo, setHyperlink } from '../ansi/sequences.js';
import { Attr, type Cell, type CellBuffer } from './buffer.js';

// Turns a new frame into the escape sequences that change the terminal's screen from the previous
// frame: only cells that changed are written, moving the cursor only where a run of unchanged cells
// lies between them, and changing colors, attributes and hyperlinks (OSC 8) only where they change.

const attrCodes: [Attr, string][] = [
    [Attr.Bold, '1'], [Attr.Faint, '2'], [Attr.Italic, '3'], [Attr.Underline, '4'], [Attr.Strike, '9'],
    [Attr.Inverse, '7'], [Attr.Overline, '53'],
];

/** Writes the cells of `next` that differ from `previous` (all of them without `previous`), with
 *  row 0 of the buffers at the screen's row `top`. Ends with the style reset and no hyperlink. */
export function diffFrames(previous: CellBuffer | undefined, next: CellBuffer, depth: ColorDepth, top = 0): string {
    let out = '', cursorX = -1, cursorY = -1;
    let style: Cell | undefined;
    const same = previous && previous.width === next.width && previous.height === next.height ? previous : undefined;
    for (let y = 0; y < next.height; y++) {
        for (let x = 0; x < next.width; x++) {
            const cell = next.cells[y * next.width + x];
            if (cell.ch === '' || (same && isSameCell(cell, same.cells[y * next.width + x])))
                continue;
            if (cursorX !== x || cursorY !== y)
                out += moveTo(top + y, x);
            if (!style || !isSameStyle(style, cell))
                out += getStyleChange(style, cell, depth);
            if ((style?.link ?? '') !== cell.link)
                out += setHyperlink(cell.link);
            style = cell;
            out += cell.ch;
            // A wide character moves the cursor two cells
            cursorX = x + (x + 1 < next.width && next.cells[y * next.width + x + 1].ch === '' ? 2 : 1);
            cursorY = y;
            if (cursorX >= next.width)
                cursorX = -1; // the cursor stays in the last column, waiting to wrap
        }
    }
    return out && out + (style?.link ? setHyperlink('') : '') + '\x1b[0m';
}

function isSameCell(a: Cell, b: Cell): boolean {
    return a.ch === b.ch && isSameStyle(a, b);
}

function isSameStyle(a: Cell, b: Cell): boolean {
    return a.fg === b.fg && a.bg === b.bg && a.attrs === b.attrs && a.underline === b.underline && a.link === b.link;
}

/** Gets the SGR sequence that changes the style from `from` (or the reset state) to `to`. */
function getStyleChange(from: Cell | undefined, to: Cell, depth: ColorDepth): string {
    const parameters: string[] = [];
    // Attributes can only be turned off one by one with codes that terminals disagree on, so
    // resetting is simpler when one goes away
    const reset = !from || (from.attrs & ~to.attrs) !== 0;
    if (reset)
        parameters.push('0');
    for (const [attr, code] of attrCodes) {
        if (to.attrs & attr && (reset || !(from!.attrs & attr)))
            parameters.push(code);
    }
    if (reset ? to.fg !== defaultColor : to.fg !== from!.fg)
        parameters.push(getColorParameters(to.fg, false, depth));
    if (reset ? to.bg !== defaultColor : to.bg !== from!.bg)
        parameters.push(getColorParameters(to.bg, true, depth));
    if (to.attrs & Attr.Underline && depth === 'truecolor'
        && (reset || to.underline !== from!.underline)) {
        const { underline: u } = to;
        // Terminals without underline colors skip colon subparameters together; semicolons can
        // make them interpret the 2 as faint text
        if (u !== defaultColor)
            parameters.push(`58:2::${(u >> 16) & 255}:${(u >> 8) & 255}:${u & 255}`);
        else if (!reset)
            parameters.push('59');
    }
    return parameters.length ? `\x1b[${parameters.join(';')}m` : '';
}
