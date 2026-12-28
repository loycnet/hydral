import { DefaultColor } from '../ansi/colors.js';
import { getGraphemeWidth, splitGraphemes } from './width.js';

// A screen's worth of cells, which a backend draws and the differ turns into escape sequences. A wide
// character (two cells) is stored in its first cell; the second holds ''. A terminal draws a
// character in one style, that of its first cell, so a translucent box that covers only the second
// cell does not change how the character looks.

/** Text attributes, as bits. */
export enum Attr {
    Bold = 1,
    Faint = 2,
    Italic = 4,
    Underline = 8,
    Strike = 16,
    Inverse = 32,
    Overline = 64,
}

export interface Cell {
    /** The grapheme shown, ' ' when empty, or '' in the second cell of a wide character. */
    ch: string;
    /** Opaque colors, 0xRRGGBB, or `DefaultColor`. */
    fg: number;
    bg: number;
    attrs: number;
    /** The underline's color, or `DefaultColor` for the text's color. */
    underline: number;
    /** The URL of the hyperlink (OSC 8) that the cell is part of, or ''. */
    link: string;
}

export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The style of text written with `writeText`. A background of undefined keeps the cells'. */
export interface TextStyle {
    fg: number;
    bg?: number;
    attrs: number;
    underline?: number;
    link?: string;
}

export class CellBuffer {
    cells: Cell[];

    constructor(readonly width: number, readonly height: number, background = DefaultColor) {
        this.cells = Array.from({ length: width * height },
                                () => ({ ch: ' ', fg: DefaultColor, bg: background, attrs: 0, underline: DefaultColor,
                                         link: '' }));
    }

    get(x: number, y: number): Cell | undefined {
        return x >= 0 && y >= 0 && x < this.width && y < this.height ? this.cells[y * this.width + x] : undefined;
    }

    /** Fills a rectangle with spaces on a background color. */
    fill(rect: Rect, bg: number, clip: Rect): void {
        this.forEachCell(rect, clip, (cell, x, y) => {
            this.breakWideCharacter(x, y);
            cell.ch = ' ';
            cell.bg = bg;
            cell.attrs = 0;
            cell.link = '';
        });
    }

    /** Writes text from (x, y) on one row, cut at `clip`; returns the column after it. */
    writeText(x: number, y: number, text: string, style: TextStyle, clip: Rect): number {
        clip = intersect(clip, { x: 0, y: 0, width: this.width, height: this.height });
        for (const grapheme of splitGraphemes(text)) {
            const width = getGraphemeWidth(grapheme);
            if (width === 0)
                continue;
            if (isInside(x, y, clip) && (width === 1 || isInside(x + 1, y, clip))) {
                this.breakWideCharacter(x, y);
                this.setText(this.cells[y * this.width + x], grapheme, style);
                if (width === 2) {
                    this.breakWideCharacter(x + 1, y);
                    this.setText(this.cells[y * this.width + x + 1], '', style);
                }
            }
            x += width;
        }
        return x;
    }

    /** Gets the rows as text, with trailing spaces removed (for tests and debugging). */
    toLines(): string[] {
        const lines: string[] = [];
        for (let y = 0; y < this.height; y++)
            lines.push(this.cells.slice(y * this.width, (y + 1) * this.width).map(c => c.ch).join('').trimEnd());
        return lines;
    }

    private setText(cell: Cell, ch: string, style: TextStyle): void {
        cell.ch = ch;
        cell.fg = style.fg;
        if (style.bg !== undefined)
            cell.bg = style.bg;
        cell.attrs = style.attrs;
        cell.underline = style.underline ?? DefaultColor;
        cell.link = style.link ?? '';
    }

    /** Before overwriting one half of a wide character, blanks the other half. */
    private breakWideCharacter(x: number, y: number): void {
        const cell = this.cells[y * this.width + x];
        const other = cell.ch === '' && x > 0 ? this.cells[y * this.width + x - 1]
            : x + 1 < this.width && this.cells[y * this.width + x + 1].ch === ''
                ? this.cells[y * this.width + x + 1] : undefined;
        if (other) {
            other.ch = ' ';
            other.link = '';
        }
    }

    private forEachCell(rect: Rect, clip: Rect, action: (cell: Cell, x: number, y: number) => void): void {
        const x0 = Math.max(rect.x, clip.x, 0), x1 = Math.min(rect.x + rect.width, clip.x + clip.width, this.width);
        const y0 = Math.max(rect.y, clip.y, 0), y1 = Math.min(rect.y + rect.height, clip.y + clip.height, this.height);
        for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++)
                action(this.cells[y * this.width + x], x, y);
        }
    }
}

/** Gets whether a cell is inside a rectangle. */
export function isInside(x: number, y: number, r: Rect): boolean {
    return x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height;
}

/** Gets the overlap of two rectangles (empty if they do not overlap). */
export function intersect(a: Rect, b: Rect): Rect {
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    return { x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
             height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y) };
}
