import { getOpacity } from '@loyc/hydral';

import { intersect, type Rect } from './buffer.js';

// What a screen shows, as a list of things to draw in each cell (docs/design/tui-head.md, S4.7).
// The collector (host/collect.ts) adds the entries, `CellCombiner` turns those of a cell into pixels,
// and a `Backend` turns the cells into output. Entries have coordinates in layout pixels, relative
// to the screen's top left corner; `DisplayList` takes positions and clips in cells.

/** One cell is this many layout pixels wide and tall, so that style sheets and event coordinates
 *  use the same pixels in every head. */
export const CellWidth = 10, CellHeight = 20;

/** Something to draw. An entry that touches several cells is one object, listed in each. */
export type Entry = FillEntry | BorderEntry | CharacterEntry | PictureEntry | GroupEntry | BackdropEntry;

/** A filled rectangle. */
export interface FillEntry {
    kind: 'fill';
    rect: Rect;
    /** 0xTTRRGGBB */
    color: number;
}

/** The lines of a border, an outline or a separator, just inside the edges of `rect`. Either all of
 *  them are `tight`, or none. */
export interface BorderEntry {
    kind: 'border';
    rect: Rect;
    /** The lines at the top, right, bottom and left. */
    sides: readonly (Stroke | undefined)[];
    /** The radii of the corners at the top left, top right, bottom right and bottom left. */
    radii: readonly number[];
}

/** A line along a side of a box. */
export interface Stroke {
    /** A CSS border style, or `tight`. */
    style: string;
    width: number;
    /** 0xTTRRGGBB, or undefined for the terminal's text color. */
    color: number | undefined;
}

/** A grapheme, in one cell or (if it is wide) two. */
export interface CharacterEntry {
    kind: 'character';
    text: string;
    x: number;
    width: number;
    style: CharacterStyle;
}

/** How a character looks; the characters of a run share one object. */
export interface CharacterStyle {
    /** 0xTTRRGGBB, or undefined for the terminal's text color. */
    color: number | undefined;
    /** Bits of `Attr`. */
    attrs: number;
    /** The color of the underline, or undefined for that of the text. */
    underlineColor: number | undefined;
    /** The URL of a hyperlink. */
    link: string | undefined;
}

/** A picture, each cell of which shows its own part. */
export interface PictureEntry {
    kind: 'picture';
    /** The cell that shows the top left corner. */
    x: number;
    y: number;
    picture: Picture;
}

/** The pixels of a picture, as many per cell as the backend asks for (`Backend.pixelsPerCell`). */
export interface Picture {
    width: number;
    height: number;
    /** Premultiplied RGBA, row by row. */
    pixels: Uint8Array;
}

/** Entries that are drawn together and then blended with what is behind them, as CSS's `opacity`
 *  does. Each cell has an object of its own, with the group's entries in that cell. */
export interface GroupEntry {
    kind: 'group';
    opacity: number;
    entries: readonly Entry[];
}

/** What darkens the screen behind a modal: a translucent color over everything, except that the
 *  terminal's default colors, which the head may not know, become faint instead. */
export interface BackdropEntry {
    kind: 'backdrop';
    color: number;
}

/** The entries of each cell of a screen, in paint order. */
export class DisplayList {
    /** By y * width + x; undefined where there is nothing to draw. */
    readonly cells: (Entry[] | undefined)[];

    /** The size is in cells. `below`, for the list of a group, is the list that it will be added to. */
    constructor(readonly width: number, readonly height: number, private readonly below?: DisplayList) {
        this.cells = new Array<Entry[] | undefined>(width * height).fill(undefined);
    }

    /** Adds an entry to each cell of `cells`, a rectangle, that is on the screen. An opaque fill replaces
     *  what it hides: the entries of a cell that it covers and, in one that it covers partly, `tight`
     *  lines, which cannot join a line at the edge of the fill. */
    add(entry: Entry, cells: Rect): void {
        const { x, y, width, height } = intersect(cells, { x: 0, y: 0, width: this.width, height: this.height });
        const isOpaque = entry.kind === 'fill' && getOpacity(entry.color) === 1;
        for (let cy = y; cy < y + height; cy++) {
            for (let cx = x; cx < x + width; cx++) {
                const i = cy * this.width + cx, old = this.cells[i];
                if (!old || hidesCell(entry, cx, cy))
                    this.cells[i] = [entry];
                else {
                    if (isOpaque)
                        this.cells[i] = old.filter(e => e.kind !== 'border' || !isTight(e));
                    this.cells[i]!.push(entry);
                }
            }
        }
    }

    /** Adds the entries of `group`, a list for the same screen, as a group with an opacity. */
    addGroup(group: DisplayList, opacity: number): void {
        for (const [i, entries] of group.cells.entries()) {
            if (entries)
                (this.cells[i] ??= []).push({ kind: 'group', opacity, entries });
        }
    }

    /** Gets the entries of a cell: none if it is off the screen. */
    get(x: number, y: number): readonly Entry[] {
        return (x >= 0 && y >= 0 && x < this.width && y < this.height && this.cells[y * this.width + x]) || [];
    }

    /** Finds what a box at (x, y) would sit on: the last fill or backdrop over that whole cell. */
    findSurface(x: number, y: number): Entry | undefined {
        return this.findTop(x, y, entry => isSurface(entry, x, y));
    }

    /** Whether a cell shows a line that others can join (not a `tight` one). */
    hasJoinableLine(x: number, y: number): boolean {
        const top = this.findTop(x, y, entry =>
            (entry.kind === 'border' && !isTight(entry)) || hidesCell(entry, x, y));
        return top?.kind === 'border';
    }

    /** Checks whether a cell shows `surface` (see `findSurface`) with at most lines, and fills of a
     *  part of the cell, on it (no character or picture). */
    isClear(x: number, y: number, surface: Entry | undefined): boolean {
        return surface === this.findTop(x, y, entry =>
            entry.kind === 'character' || entry.kind === 'picture' || entry.kind === 'group'
            || isSurface(entry, x, y));
    }

    /** Finds the last entry of a cell that matches, in this list or else in those below it. */
    private findTop(x: number, y: number, isMatch: (entry: Entry) => boolean): Entry | undefined {
        const entries = this.get(x, y);
        let i = entries.length - 1;
        while (i >= 0 && !isMatch(entries[i]))
            i--;
        return entries[i] ?? this.below?.findTop(x, y, isMatch);
    }
}

function isTight(entry: BorderEntry): boolean {
    return entry.sides.some(side => side?.style === 'tight');
}

/** Whether an entry is an opaque fill of the whole cell at (x, y). */
function hidesCell(entry: Entry, x: number, y: number): boolean {
    return entry.kind === 'fill' && getOpacity(entry.color) === 1 && coversCell(entry.rect, x, y);
}

function isSurface(entry: Entry, x: number, y: number): boolean {
    return entry.kind === 'fill' ? coversCell(entry.rect, x, y) : entry.kind === 'backdrop';
}

/** Whether a rectangle, in pixels, covers the whole cell at (x, y). */
export function coversCell(rect: Rect, x: number, y: number): boolean {
    const left = x * CellWidth, top = y * CellHeight;
    return rect.x <= left && rect.y <= top && rect.x + rect.width >= left + CellWidth
        && rect.y + rect.height >= top + CellHeight;
}

export interface PixelSize {
    width: number;
    height: number;
}

/** Turns a display list into output. */
export interface Backend<Output> {
    /** How many pixels it wants a cell to have, from `CellCombiner` and in pictures. */
    readonly pixelsPerCell: PixelSize;
    /** `background` is the color of the terminal's background, as reported or assumed. */
    draw(list: DisplayList, background: number): Output;
}
