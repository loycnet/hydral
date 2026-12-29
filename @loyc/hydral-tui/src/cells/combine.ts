import { getOpacity, isLightColor, mixColors, packColor } from '@loyc/hydral';

import { averageColors, DefaultColor } from '../ansi/colors.js';
import { intersect, type Rect } from './buffer.js';
import {
    CellHeight, CellWidth, coversCell, type BorderEntry, type CharacterEntry, type Entry, type FillEntry,
    type GroupEntry, type PictureEntry, type PixelSize, type Stroke,
} from './displayList.js';

// Turns what a cell's entries draw into pixels, for any backend (docs/design/tui-head.md, S4.7).
//
// A cell can show only one background color behind a line or a character: here, that of the last
// fill that reached the cell. So the lines are kept apart from the fills until the end. For example,
// a popup's fill starts at its border, in the middle of a cell, so that a line of the page can lead
// up to the border there; but the whole cell gets the popup's color.

/** What a cell shows. */
export interface CombinedCell {
    /** The colors of the pixels, row by row: opaque, or `DefaultColor` where nothing covers the
     *  terminal's background. Undefined if they all are `background`, or if there is a `character`
     *  without a picture behind it. */
    pixels: number[] | undefined;
    /** The color behind what is drawn: with a line or a character, that of the last fill that
     *  reached the cell; with a picture, the color behind that; otherwise `DefaultColor` unless the
     *  whole cell has another color. */
    background: number;
    /** The character on top, if any. */
    character: VisibleCharacter | undefined;
    /** Whether a backdrop covers something in the terminal's default colors. */
    isFaint: boolean;
    /** Whether the pixels show a part of a picture. */
    showsPicture: boolean;
}

/** A character with its final colors: opaque, or `DefaultColor`. */
export interface VisibleCharacter {
    entry: CharacterEntry;
    color: number;
    underlineColor: number;
}

/** What has been drawn in a cell so far. */
interface Layers {
    /** The color of the last fill that reached the cell. */
    background: number;
    /** The color of each pixel without the lines, if they are not all `background`. */
    fills: number[] | undefined;
    /** The color of the lines in each pixel, as opaque as they cover it, if any were drawn. */
    lines: number[] | undefined;
    /** The color behind the last picture, if any was drawn since the last opaque fill. */
    behindPicture: number | undefined;
    character: VisibleCharacter | undefined;
    isFaint: boolean;
}

const noLine = 0xff000000;

/** Combines the entries of cells. */
export class CellCombiner {
    private readonly terminalText: number;
    private readonly pixelCount: number;
    /** The position of the cell being combined, in cells. */
    private x = 0;
    private y = 0;

    /** Gives cells `size` pixels. `terminalBackground` is the color of the terminal's background, which
     *  translucent colors blend with where nothing covers it. */
    constructor(private readonly size: PixelSize, private readonly terminalBackground: number) {
        this.terminalText = isLightColor(terminalBackground) ? 0x000000 : 0xffffff;
        this.pixelCount = size.width * size.height;
    }

    /** Combines the entries of the cell at (x, y). */
    combine(entries: readonly Entry[], x: number, y: number): CombinedCell {
        this.x = x;
        this.y = y;
        const { background, fills, lines, behindPicture, character, isFaint } = this.draw(entries, {
            background: DefaultColor, fills: undefined, lines: undefined, behindPicture: undefined, character: undefined,
            isFaint: false,
        });
        const showsPicture = behindPicture !== undefined;
        if (character)
            return { pixels: showsPicture ? fills : undefined, background, character, isFaint, showsPicture };
        if (lines && hasLines({ lines })) {
            const behind = showsPicture ? fills : undefined;
            return { pixels: lines.map((line, i) => this.blend(behind ? behind[i] : background, line)),
                     background: behindPicture ?? background, character, isFaint, showsPicture };
        }
        return { pixels: fills, background: fills ? behindPicture ?? DefaultColor : background, character, isFaint,
                 // A fill of a part of the cell, unlike one of the whole cell, leaves some of the picture
                 showsPicture: !!fills && hasPicture(entries) };
    }

    private draw(entries: readonly Entry[], cell: Layers): Layers {
        for (const entry of entries) {
            if (entry.kind === 'fill')
                this.drawFill(cell, entry);
            else if (entry.kind === 'border')
                this.drawBorder(cell, entry);
            else if (entry.kind === 'character')
                this.drawCharacter(cell, entry);
            else if (entry.kind === 'picture')
                this.drawPicture(cell, entry);
            else if (entry.kind === 'backdrop')
                this.drawBackdrop(cell, entry.color);
            else
                cell = this.drawGroup(cell, entry);
        }
        return cell;
    }

    private drawFill(cell: Layers, { rect, color }: FillEntry): void {
        const opacity = getOpacity(color), rgb = color & 0xffffff, isWhole = coversCell(rect, this.x, this.y);
        const oldBackground = cell.background;
        cell.background = this.blend(oldBackground, color);
        if (opacity >= 1) {
            cell.character = cell.behindPicture = undefined;
            cell.isFaint = false;
        } else if (cell.character)
            cell.character = this.mixCharacter(cell.character, rgb, rgb, opacity);
        if (isWhole && opacity >= 1)
            cell.fills = cell.lines = undefined;
        else if (!isWhole || cell.fills || cell.lines) {
            const columns = this.getColumns(rect), rows = this.getRows(rect), { width } = this.size;
            const fills = cell.fills ??= new Array<number>(this.pixelCount).fill(oldBackground);
            for (let i = 0; i < this.pixelCount; i++) {
                const coverage = columns[i % width] * rows[Math.floor(i / width)];
                fills[i] = mix(fills[i], rgb, coverage * opacity, this.terminalBackground);
                if (cell.lines) {
                    cell.lines[i] = opacity >= 1 ? mixColors(cell.lines[i], noLine, coverage)
                        : tintLine(cell.lines[i], rgb, coverage * opacity);
                }
            }
        }
    }

    /** Draws lines, each pixel as opaque as they cover it. Where two lines share a pixel, the one
     *  that covers more of it shows, or else the later one. A line hides the character behind it. */
    private drawBorder(cell: Layers, { rect, sides, radii }: BorderEntry): void {
        const { width, height } = this.size, pixelWidth = CellWidth / width, pixelHeight = CellHeight / height;
        const inner = insetRect(rect, sides, () => 1), areas = [rect, inner];
        if (sides.some(side => side?.style === 'double')) {
            // Leave out the gap between the two lines
            areas.splice(1, 0, ...[1 / 3, 2 / 3].map(part =>
                insetRect(rect, sides, side => side.style === 'double' ? part : 1)));
        }
        const coverages = areas.map(area => ({ columns: this.getColumns(area), rows: this.getRows(area) }));
        const lines = cell.lines ??= new Array<number>(this.pixelCount).fill(noLine);
        const isRounded = this.touchesRoundedCorner(rect, radii);
        // Dashed lines have no gaps in the cell of a corner, or some corners would lack an arm
        const isCorner = hasSide('columns') && hasSide('rows');
        for (let i = 0; i < this.pixelCount; i++) {
            const column = i % width, row = Math.floor(i / width);
            const x = this.x * CellWidth + column * pixelWidth, y = this.y * CellHeight + row * pixelHeight;
            // The areas alternate between what is drawn and what is left out of it
            let coverage = 0;
            for (let a = 0; a < coverages.length; a++)
                coverage += coverages[a].columns[column] * coverages[a].rows[row] * (a % 2 ? -1 : 1);
            if (coverage > 0) {
                const side = y < inner.y && sides[0] ? 0 : y + pixelHeight > inner.y + inner.height && sides[2] ? 2
                    : x < inner.x && sides[3] ? 3 : 1;
                const { style, color = this.terminalText } = sides[side]!;
                if (isRounded)
                    coverage = Math.min(coverage, this.getCornerCoverage(rect, radii, sides, x, y));
                const opacity = coverage * getOpacity(color);
                if (opacity > 0 && opacity >= getOpacity(lines[i]) - RoundingError
                    && (isCorner && style === 'dashed'
                        || isDashOn(style, this.x * width + column, this.y * height + row, side % 2 === 0))) {
                    lines[i] = mixColors(noLine, color & 0xffffff, opacity);
                    cell.character = undefined;
                }
            }
        }

        /** Whether the cell has a part of a vertical side (in its columns) or a horizontal one (in
         *  its rows). */
        function hasSide(axis: 'columns' | 'rows'): boolean {
            const [outer, inside] = [coverages[0], coverages[coverages.length - 1]];
            return outer[axis].some((part, i) => part > inside[axis][i]);
        }
    }

    private drawCharacter(cell: Layers, entry: CharacterEntry): void {
        const { color, underlineColor } = entry.style;
        cell.character = {
            entry, color: color === undefined ? DefaultColor : this.blend(cell.background, color),
            underlineColor: underlineColor === undefined ? DefaultColor : this.blend(cell.background, underlineColor),
        };
        cell.isFaint = false;
    }

    /** Draws the cell's part of a picture on the fills and lines, which become one picture with it, and
     *  hides the character. A character drawn on it later gets its average color as background. */
    private drawPicture(cell: Layers, { x, y, picture }: PictureEntry): void {
        const { width, height } = this.size, { lines } = cell, { pixels } = picture;
        const start = (this.y - y) * height * picture.width + (this.x - x) * width;
        const fills = cell.fills ??= new Array<number>(this.pixelCount).fill(cell.background);
        for (let i = 0; i < this.pixelCount; i++) {
            const at = 4 * (start + Math.floor(i / width) * picture.width + i % width);
            const transparency = 1 - pixels[at + 3] / 255;
            if (lines)
                fills[i] = this.blend(fills[i], lines[i]);
            if (transparency < 1) {
                const behind = fills[i] === DefaultColor ? this.terminalBackground : fills[i];
                fills[i] = packColor(pixels[at] + (behind >> 16 & 255) * transparency,
                                     pixels[at + 1] + (behind >> 8 & 255) * transparency,
                                     pixels[at + 2] + (behind & 255) * transparency);
            }
        }
        cell.behindPicture = cell.background;
        cell.background = averageColors(fills, this.terminalBackground);
        cell.lines = cell.character = undefined;
        cell.isFaint = false;
    }

    private drawBackdrop(cell: Layers, color: number): void {
        const opacity = getOpacity(color), rgb = color & 0xffffff;
        const darken = (old: number) => old === DefaultColor ? old : mixColors(old, rgb, opacity);
        const { character } = cell;
        cell.isFaint ||= cell.background === DefaultColor || character?.color === DefaultColor;
        cell.background = darken(cell.background);
        cell.fills = cell.fills?.map(darken);
        cell.lines = cell.lines?.map(line => tintLine(line, rgb, opacity));
        cell.character = character && { ...character, color: darken(character.color),
                                        underlineColor: darken(character.underlineColor) };
    }

    /** Draws the group on a copy of the cell, and mixes the cell with that. */
    private drawGroup(before: Layers, { entries, opacity }: GroupEntry): Layers {
        const after = this.draw(entries, { ...before, fills: before.fills?.slice(), lines: before.lines?.slice() });
        const mixBackgrounds = (a: number, b: number) => mix(a, b, opacity, this.terminalBackground);
        const top = after.character, isNew = !!top && top.entry !== before.character?.entry;
        const getPixel = (pixels: number[] | undefined, i: number, otherwise: number) =>
            pixels ? pixels[i] : otherwise;
        const mixPixels = (a: number[] | undefined, b: number[] | undefined, mixPixel: (i: number) => number) =>
            a || b ? Array.from({ length: this.pixelCount }, (_, i) => mixPixel(i)) : undefined;
        // Lines and characters of the group fade in from the background, and those behind it fade
        // out, except a character that lines or a picture of the group replace
        const isReplaced = hasLines(after) || hasPicture(entries);
        const resolve = (color: number) => color === DefaultColor ? this.terminalBackground : color;
        const start = isNew ? { ...top, color: resolve(before.background), underlineColor: resolve(before.background) }
            : top || !isReplaced ? before.character : undefined;
        return {
            ...after,
            background: mixBackgrounds(before.background, after.background),
            // A picture still shows through the group's opaque fills
            behindPicture: after.behindPicture ?? (before.behindPicture === undefined ? undefined
                : mixBackgrounds(before.behindPicture, after.background)),
            fills: mixPixels(before.fills, after.fills, i => mixBackgrounds(
                getPixel(before.fills, i, before.background), getPixel(after.fills, i, after.background))),
            lines: mixPixels(before.lines, after.lines, i => {
                const pair = [before, after].map(({ lines }) => getPixel(lines, i, noLine));
                const coverage = Math.max(...pair.map(getOpacity));
                if (coverage === 0)
                    return noLine;
                // Express both lines with the same coverage, by mixing the thinner one's color with
                // the background around it
                const [from, to] = [before, after].map(({ background }, j) =>
                    mixColors(resolve(background), pair[j] & 0xffffff, getOpacity(pair[j]) / coverage));
                return mixColors(noLine, mixColors(from, to, opacity), coverage);
            }),
            character: start && this.mixCharacter(start, top?.color ?? resolve(after.background),
                                                  top?.underlineColor ?? resolve(after.background), opacity),
        };
    }

    private mixCharacter({ entry, ...old }: VisibleCharacter, color: number, underlineColor: number, amount: number)
        : VisibleCharacter {
        return {
            entry, color: mix(old.color, color, amount, this.terminalText),
            underlineColor: entry.style.underlineColor === undefined ? DefaultColor
                : mix(old.underlineColor, underlineColor, amount, this.terminalText),
        };
    }

    /** Draws a color, which may be translucent, over an opaque one. */
    private blend(below: number, color: number): number {
        return mix(below, color & 0xffffff, getOpacity(color), this.terminalBackground);
    }

    /** Gets the part of each column of pixels that lies between the left and right of `rect`. */
    private getColumns(rect: Rect): number[] {
        return getCoverages(rect.x - this.x * CellWidth, rect.width, CellWidth, this.size.width);
    }

    /** Gets the part of each row of pixels that lies between the top and bottom of `rect`. */
    private getRows(rect: Rect): number[] {
        return getCoverages(rect.y - this.y * CellHeight, rect.height, CellHeight, this.size.height);
    }

    /** Whether the cell has a part of the square at a corner of `rect` that its radius rounds. */
    private touchesRoundedCorner(rect: Rect, radii: readonly number[]): boolean {
        const cell = { x: this.x * CellWidth, y: this.y * CellHeight, width: CellWidth, height: CellHeight };
        return radii.some((radius, i) => {
            const x = i === 0 || i === 3 ? rect.x : rect.x + rect.width - radius;
            const y = i < 2 ? rect.y : rect.y + rect.height - radius;
            const overlap = intersect(cell, { x, y, width: radius, height: radius });
            return overlap.width > 0 && overlap.height > 0;
        });
    }

    /** Gets the part of the pixel at (x, y) that lies in a ring of lines with rounded corners. */
    private getCornerCoverage(rect: Rect, radii: readonly number[], sides: BorderEntry['sides'], x: number, y: number)
        : number {
        const inner = insetRect(rect, sides, () => 1);
        const innerRadii = radii.map((radius, i) => Math.max(0, radius - (sides[i < 2 ? 0 : 2]?.width ?? 0)));
        let count = 0;
        for (let i = 0; i < samples * samples; i++) {
            const px = x + (i % samples + 0.5) / samples * CellWidth / this.size.width;
            const py = y + (Math.floor(i / samples) + 0.5) / samples * CellHeight / this.size.height;
            if (isInRoundedRect(px, py, rect, radii) && !isInRoundedRect(px, py, inner, innerRadii))
                count++;
        }
        return count / (samples * samples);
    }
}

/** How much the opacity of a line may change when its color is packed into a number. */
const RoundingError = 1 / 255;

/** The points per side of a pixel at which `getCornerCoverage` samples it. */
const samples = 5;

/** Whether a line of some style is on at a pixel of the screen. Dashes are three pixels long and one
 *  apart, and dots one and one. Since they depend on the place on the screen, not in the line,
 *  neighboring cells and lines that meet agree. */
function isDashOn(style: string, x: number, y: number, isHorizontal: boolean): boolean {
    return style === 'dashed' ? (isHorizontal ? x : y) % 4 !== 0 : style !== 'dotted' || (x + y) % 2 === 0;
}

/** Mixes an opaque color toward another. `assumed` stands for `DefaultColor`. */
function mix(a: number, b: number, amount: number, assumed: number): number {
    return amount <= 0 || a === b ? a : amount >= 1 ? b
        : mixColors(a === DefaultColor ? assumed : a, b === DefaultColor ? assumed : b, amount);
}

/** Mixes the color of a line toward that of a fill over it, keeping the line's opacity. */
function tintLine(line: number, color: number, amount: number): number {
    return ((line & 0xff000000) | mixColors(line & 0xffffff, color, amount)) >>> 0;
}

/** Moves each edge that has a line inward, by the part `getPart` of the line's width. */
function insetRect(rect: Rect, sides: BorderEntry['sides'], getPart: (side: Stroke) => number): Rect {
    const [top, right, bottom, left] = [0, 1, 2, 3].map(i => sides[i] ? sides[i].width * getPart(sides[i]) : 0);
    return { x: rect.x + left, y: rect.y + top, width: rect.width - left - right, height: rect.height - top - bottom };
}

/** Divides `size` in `count` pixels, and gets the part of each that lies in the `length` from `start`. */
function getCoverages(start: number, length: number, size: number, count: number): number[] {
    const pixel = size / count, parts: number[] = [];
    for (let i = 0; i < count; i++) {
        const overlap = Math.min(start + length, (i + 1) * pixel) - Math.max(start, i * pixel);
        parts.push(Math.max(0, overlap) / pixel);
    }
    return parts;
}

function hasLines({ lines }: Pick<Layers, 'lines'>): boolean {
    return !!lines?.some(line => getOpacity(line) > 0);
}

/** `radii` are those of the corners at the top left, top right, bottom right and bottom left. */
function isInRoundedRect(x: number, y: number, rect: Rect, radii: readonly number[]): boolean {
    const left = x - rect.x, top = y - rect.y, right = rect.width - left, bottom = rect.height - top;
    const isInCorner = (radius: number, dx: number, dy: number) =>
        dx >= radius || dy >= radius || Math.hypot(radius - dx, radius - dy) <= radius;
    return left >= 0 && top >= 0 && right > 0 && bottom > 0 && isInCorner(radii[0], left, top)
        && isInCorner(radii[1], right, top) && isInCorner(radii[2], right, bottom)
        && isInCorner(radii[3], left, bottom);
}

/** Whether a cell's entries include a picture, which others may hide. */
export function hasPicture(entries: readonly Entry[]): boolean {
    return entries.some(entry => entry.kind === 'picture' || (entry.kind === 'group' && hasPicture(entry.entries)));
}
