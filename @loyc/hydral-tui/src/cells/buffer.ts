import { getOpacity, isLightColor, mixColors } from '@loyc/hydral';

import { defaultColor } from '../ansi/colors.js';
import { down, getBoxGlyph, left, mergeArms, right, up } from './boxDrawing.js';
import { getGraphemeWidth, splitGraphemes } from './width.js';

// A screen's worth of cells, which the painter draws into and the differ turns into escape
// sequences. A wide character (two cells) is stored in its first cell; the second holds ''. A terminal
// draws a character in one style, that of its first cell, so a translucent box that covers only the
// second cell does not change how the character looks.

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
    /** Opaque colors, 0xRRGGBB, or `defaultColor`. */
    fg: number;
    bg: number;
    attrs: number;
    /** The underline's color, or `defaultColor` for the text's color. */
    underline: number;
    /** The arms of a box-drawing character in this cell (see boxDrawing.ts), so that lines drawn
     *  later can join it; 0 for anything else. */
    arms: number;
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

    constructor(readonly width: number, readonly height: number, background = defaultColor) {
        this.cells = Array.from({ length: width * height },
                                () => ({ ch: ' ', fg: defaultColor, bg: background, attrs: 0, underline: defaultColor,
                                         arms: 0, link: '' }));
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
            cell.arms = 0;
            cell.link = '';
        });
    }

    /** Paints a box's color over a cell. An opaque color blanks the cell, and what a cell shows is still
     *  visible through a translucent one, but lines drawn later do not join its lines. `background` is
     *  the color of the terminal's background. */
    cover(x: number, y: number, color: number, background: number): void {
        const cell = this.get(x, y), opacity = getOpacity(color);
        if (cell && opacity < 1) {
            tint(cell, color & 0xffffff, opacity, background);
            cell.arms = 0;
        } else {
            const rect = { x, y, width: 1, height: 1 };
            this.fill(rect, color, rect);
        }
    }

    /** Fades what was painted since the cells were as in `before` (a copy, which this takes), as CSS's
     *  `opacity` does: mixes each cell's colors with those from before. A character from before shows
     *  through a cell that is blank now, unless `isText` says that text put the blank there. */
    fade(before: Cell[], opacity: number, background: number, isText: (index: number) => boolean): void {
        const painted = this.cells;
        this.cells = before;
        for (const [i, cell] of before.entries()) {
            const top = painted[i];
            if (top.ch === ' ' && cell.ch !== ' ' && !isText(i))
                tint(cell, top.bg, opacity, background);
            else {
                if (top.ch !== cell.ch) {
                    this.breakWideCharacter(i % this.width, Math.floor(i / this.width));
                    // A new character is drawn on the background, not on the old character
                    cell.fg = cell.underline = cell.bg === defaultColor ? background : cell.bg;
                }
                mixCellColors(cell, top, opacity, background);
                Object.assign(cell, { ch: top.ch, attrs: top.attrs, arms: top.arms, link: top.link });
            }
        }
    }

    /** Sets the background of a rectangle's cells, keeping what they show. */
    setBackground(rect: Rect, bg: number, clip: Rect): void {
        this.forEachCell(rect, clip, cell => cell.bg = bg);
    }

    /** Writes text from (x, y) on one row, cut at `clip`; returns the column after it. `onWrite`
     *  learns each cell written (a wide character cut by `clip` is not). */
    writeText(x: number, y: number, text: string, style: TextStyle, clip: Rect,
              onWrite?: (x: number) => void): number {
        clip = intersect(clip, { x: 0, y: 0, width: this.width, height: this.height });
        for (const grapheme of splitGraphemes(text)) {
            const width = getGraphemeWidth(grapheme);
            if (width === 0)
                continue;
            if (isInside(x, y, clip) && (width === 1 || isInside(x + 1, y, clip))) {
                this.breakWideCharacter(x, y);
                this.setText(this.cells[y * this.width + x], grapheme, style);
                onWrite?.(x);
                if (width === 2) {
                    this.breakWideCharacter(x + 1, y);
                    this.setText(this.cells[y * this.width + x + 1], '', style);
                    onWrite?.(x + 1);
                }
            }
            x += width;
        }
        return x;
    }

    /** Draws box-drawing arms in a cell, joining any already there. */
    drawArms(x: number, y: number, arms: number, fg: number, clip: Rect, rounded = false,
             dash?: 'dashed' | 'dotted'): void {
        if (!isInside(x, y, clip) || !this.get(x, y))
            return;
        this.breakWideCharacter(x, y);
        const cell = this.cells[y * this.width + x];
        const joined = cell.arms ? mergeArms(cell.arms, arms) : arms;
        // The two sides that meet at a rounded corner both draw it
        const isRounded = rounded && (!cell.arms || (joined === cell.arms && '╭╮╯╰'.includes(cell.ch)));
        cell.ch = getBoxGlyph(joined, isRounded, cell.arms ? undefined : dash);
        cell.arms = joined;
        cell.fg = fg;
        cell.attrs = 0;
        cell.link = '';
    }

    /** Removes the arms of a cell's line that lead to a cell for which `isHidden`. */
    removeArms(x: number, y: number, isHidden: (x: number, y: number) => boolean): void {
        const cell = this.cells[y * this.width + x], oldArms = cell.arms;
        for (const [direction, dx, dy] of [[up, 0, -1], [down, 0, 1], [left, -1, 0], [right, 1, 0]]) {
            if (isHidden(x + dx, y + dy))
                cell.arms &= ~(3 << direction);
        }
        if (cell.arms !== oldArms)
            cell.ch = getBoxGlyph(cell.arms);
    }

    /** Draws a character whose shape splits the cell between the foreground and the background,
     *  such as a half block, keeping the cell's background. */
    drawBlock(x: number, y: number, ch: string, fg: number, clip: Rect): void {
        if (!isInside(x, y, clip) || !this.get(x, y))
            return;
        this.breakWideCharacter(x, y);
        const cell = this.cells[y * this.width + x];
        cell.ch = ch;
        cell.fg = fg;
        cell.attrs = 0;
        cell.arms = 0;
        cell.link = '';
    }

    /** Adds attributes (such as an underline in a color) to the cells of a rectangle. */
    addAttributes(rect: Rect, attrs: number, clip: Rect, underline = defaultColor): void {
        this.forEachCell(rect, clip, cell => {
            cell.attrs |= attrs;
            if (attrs & Attr.Underline)
                cell.underline = underline;
        });
    }

    /** Darkens (or, on a light background, lightens) every cell toward `toward` by `amount`, as a
     *  modal's backdrop does. Cells in the terminal's default colors become faint instead. */
    dim(toward: number, amount: number): void {
        for (const cell of this.cells) {
            if (cell.fg === defaultColor || cell.bg === defaultColor)
                cell.attrs |= Attr.Faint;
            const target = { fg: getTarget(cell.fg), bg: getTarget(cell.bg), underline: getTarget(cell.underline) };
            mixCellColors(cell, target, amount, toward);
        }

        function getTarget(color: number) {
            return color === defaultColor ? defaultColor : toward;
        }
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
        cell.underline = style.underline ?? defaultColor;
        cell.arms = 0;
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

/** Mixes all of a cell's colors toward one color by `amount`, as if behind a translucent box. */
function tint(cell: Cell, color: number, amount: number, background: number): void {
    const underline = cell.underline === defaultColor ? defaultColor : color;
    mixCellColors(cell, { fg: color, bg: color, underline }, amount, background);
}

/** Mixes a cell's colors toward others by `amount`. The terminal's default background counts as
 *  `background`, and its default text color as white or black, whichever contrasts with that. */
function mixCellColors(cell: Cell, toward: Pick<Cell, 'fg' | 'bg' | 'underline'>, amount: number,
                       background: number): void {
    const foreground = isLightColor(background) ? 0x000000 : 0xffffff;
    cell.fg = mix(cell.fg, toward.fg, foreground);
    cell.bg = mix(cell.bg, toward.bg, background);
    cell.underline = toward.underline === defaultColor ? defaultColor
        : mix(cell.underline, toward.underline, foreground);

    function mix(a: number, b: number, assumed: number) {
        return a === b ? a
            : mixColors(a === defaultColor ? assumed : a, b === defaultColor ? assumed : b, amount);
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
