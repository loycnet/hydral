import { Attr, type CellBuffer } from '../cells/buffer.js';
import { getPath, hasHandler } from './dispatch.js';
import type { HostNode } from './nodes.js';

// Text that the user selects on the screen with the mouse, as in a terminal (docs/design/tui-head.md,
// S6.5): a drag selects cells in reading order, from the cell pressed to the cell under the mouse
// with whole rows between, or with Alt, a rectangle; a double click selects a word and a triple
// click a row. The session keeps one per terminal, and paints and copies it from the screen's cells.

/** What a selection grows by while dragging: cells, words (after a double click) or rows (after a
 *  triple click). */
export type SelectionUnit = 'cell' | 'word' | 'row';

/** A part of a row: cells `x0` to `x1`, not including `x1`. */
interface RowSpan {
    y: number;
    x0: number;
    x1: number;
}

/** The cells selected on the screen of one `TuiSession`. */
export class ScreenSelection {
    /** The cell under the mouse, where the selection ends. */
    head: [number, number];

    /** `anchor` is the cell pressed, where the selection starts. */
    constructor(readonly anchor: [number, number], readonly unit: SelectionUnit, public isRectangle: boolean) {
        this.head = anchor;
    }

    /** Whether it selects nothing: a press that did not move, unless it selected a word or a row. */
    get isEmpty(): boolean {
        return this.unit === 'cell' && this.head[0] === this.anchor[0] && this.head[1] === this.anchor[1];
    }

    /** Shows the selected cells in reverse video, which the pointer of pointer mode, drawn by
     *  inverting its cell afterwards, stands out from. */
    paint(buffer: CellBuffer): void {
        for (const { y, x0, x1 } of this.getSpans(buffer)) {
            for (let x = x0; x < x1; x++)
                buffer.get(x, y)!.attrs |= Attr.Inverse;
        }
    }

    /** Gets the selected text: each row's cells without trailing spaces, rows joined by newlines. */
    getText(buffer: CellBuffer): string {
        return this.getSpans(buffer).map(({ y, x0, x1 }) => {
            let text = '';
            for (let x = x0; x < x1; x++)
                text += buffer.get(x, y)!.ch;
            return text.trimEnd();
        }).join('\n');
    }

    /** Gets the selected part of each row, inside the buffer, with wide characters whole. */
    private getSpans(buffer: CellBuffer): RowSpan[] {
        const { width, height } = buffer;
        const [[ax, ay], [hx, hy]] = [this.anchor, this.head].map(([x, y]) =>
            [Math.max(0, Math.min(width - 1, x)), Math.max(0, Math.min(height - 1, y))]);
        const spans: RowSpan[] = [];
        if (this.isRectangle) {
            for (let y = Math.min(ay, hy); y <= Math.max(ay, hy); y++)
                spans.push({ y, x0: Math.min(ax, hx), x1: Math.max(ax, hx) + 1 });
        } else {
            let [[sx, sy], [ex, ey]] = ay < hy || (ay === hy && ax <= hx)
                ? [[ax, ay], [hx, hy]] : [[hx, hy], [ax, ay]];
            if (this.unit === 'row')
                [sx, ex] = [0, width - 1];
            else if (this.unit === 'word')
                [sx, ex] = [findWordEdge(buffer, sx, sy, -1), findWordEdge(buffer, ex, ey, 1)];
            for (let y = sy; y <= ey; y++)
                spans.push({ y, x0: y === sy ? sx : 0, x1: y === ey ? ex + 1 : width });
        }
        for (const span of spans) {
            if (buffer.get(span.x0, span.y)?.ch === '')
                span.x0--;
            if (buffer.get(span.x1, span.y)?.ch === '')
                span.x1++;
        }
        return spans;
    }
}

/** Whether a press on `target` starts a selection: when no node on its path, inside the layer that
 *  it is in, takes presses or clicks (as buttons and text boxes do). A layer's own handlers, such as
 *  a modal's for clicks on its backdrop, do not count. */
export function canSelectFrom(target: HostNode): boolean {
    const path = getPath(target), layer = path.findIndex(node => node.props.layer);
    const inside = layer < 0 ? path : path.slice(0, layer);
    return !pressEvents.some(name => hasHandler(inside, name));
}

const pressEvents = ['PointerDown', 'PointerUp', 'Click'];

/** Finds the first (`direction` -1) or last (1) cell of the word at a cell in its row: a run of
 *  letters, digits and '_', of spaces, or of one other character repeated. */
function findWordEdge(buffer: CellBuffer, x: number, y: number, direction: 1 | -1): number {
    const kind = getCharacterKind(buffer, x, y);
    while (buffer.get(x + direction, y) && getCharacterKind(buffer, x + direction, y) === kind)
        x += direction;
    return x;
}

function getCharacterKind(buffer: CellBuffer, x: number, y: number): string {
    // The second half of a wide character belongs to the first
    const ch = buffer.get(x, y)!.ch || buffer.get(x - 1, y)?.ch || ' ';
    return /^[\p{L}\p{N}_]/u.test(ch) ? 'word' : ch.trim() ? ch : ' ';
}
