import { DefaultColor } from '../ansi/colors.js';
import { Attr, CellBuffer, type Cell } from './buffer.js';
import { MaskSize, pickCharacter, pickPictureCharacter, type PickedCharacter } from './characters.js';
import { CellCombiner, hasPicture, type CombinedCell } from './combine.js';
import {
    CellWidth, type Backend, type CharacterEntry, type DisplayList, type Entry, type Picture, type PixelSize,
} from './displayList.js';

/** Draws a display list as cells that any terminal can show: text, box-drawing
 *  lines, blocks and braille. */
export const plainBackend: Backend<CellBuffer> = {
    pixelsPerCell: MaskSize,

    draw(list, background) {
        const buffer = new CellBuffer(list.width, list.height);
        drawCells(list, background, buffer);
        return buffer;
    },
};

/** Takes the pictures that `drawCells` leaves out of the cells, for `SimpleKitty`. */
export interface PictureTarget {
    /** How many pixels a cell has, in `pixels` and in the list's pictures. */
    size: PixelSize;
    /** Gets the pixels of each cell that shows a picture (see `CombinedCell`), by y * width + x. */
    pixels: Map<number, readonly number[]>;
}

/** Draws a display list in a buffer of the same size. With `pictures`, cells that show a picture get
 *  only their text, on the default background, and `pictures` gets the rest. */
export function drawCells(list: DisplayList, background: number, buffer: CellBuffer, pictures?: PictureTarget): void {
    const combiner = new CellCombiner(MaskSize, background);
    const pictureCombiner = pictures && new CellCombiner(pictures.size, background);
    // The cell to the left, and the character in it
    let left: Cell | undefined, leftEntry: CharacterEntry | undefined;
    for (const [i, entries] of list.cells.entries()) {
        const cell = buffer.cells[i], x = i % list.width, y = Math.floor(i / list.width);
        let entry: CharacterEntry | undefined;
        if (entries) {
            const { pixels, background: bg, character, isFaint } = combine(entries, x, y, i);
            entry = character?.entry;
            if (character) {
                const { text, style } = character.entry;
                cell.ch = text;
                cell.fg = character.color;
                cell.bg = bg;
                cell.attrs = style.attrs;
                cell.underline = character.underlineColor;
                cell.link = style.link ?? '';
            } else if (pixels?.some(color => color !== pixels[0]))
                Object.assign(cell, pickCharacterOnce(entries, x, y, pixels, bg, background));
            else
                cell.bg = pixels ? pixels[0] : bg;
            if (isFaint)
                cell.attrs |= Attr.Faint;
        }
        // A wide character needs both of its cells
        const isSecondHalf = !!entry && entry.x < x * CellWidth;
        if (isSecondHalf && entry === leftEntry)
            cell.ch = '';
        else {
            if (isSecondHalf)
                blank(cell);
            if (left && leftEntry && leftEntry.x + leftEntry.width > x * CellWidth && x > 0)
                blank(left);
        }
        [left, leftEntry] = [cell, entry];
    }

    function combine(entries: readonly Entry[], x: number, y: number, i: number): CombinedCell {
        if (pictures && hasPicture(entries)) {
            const cell = pictureCombiner!.combine(entries, x, y);
            if (cell.showsPicture) {
                pictures.pixels.set(i, cell.pixels!);
                // WezTerm does not draw text in the color of the terminal's background, even on an image
                if (cell.character?.color === background)
                    cell.character.color ^= 1;
            }
            if (cell.showsPicture || !cell.pixels)
                return { ...cell, pixels: undefined, background: cell.showsPicture ? DefaultColor : cell.background };
        }
        return combiner.combine(entries, x, y);
    }
}

/** What was picked for a cell of a picture, and for what. */
interface Pick {
    pixels: readonly number[];
    background: number;
    terminalBackground: number;
    character: PickedCharacter;
}

/** The last pick for each cell of each picture, by y * width + x in cells. */
const picks = new WeakMap<Picture, Pick[]>();

/** Picks a character for the cell at (x, y), but if it has a picture, only if its pixels or colors
 *  changed since the last frame. Most of a picture's cells have more than two colors, for which
 *  characters.ts has no cache, so this makes frames several times faster. */
function pickCharacterOnce(entries: readonly Entry[], x: number, y: number, pixels: readonly number[],
                           background: number, terminalBackground: number): PickedCharacter {
    const entry = entries.find(e => e.kind === 'picture');
    if (!entry)
        return pickCharacter(pixels, background, terminalBackground);
    let picksOfPicture = picks.get(entry.picture);
    if (!picksOfPicture)
        picks.set(entry.picture, picksOfPicture = []);
    const i = (y - entry.y) * entry.picture.width / MaskSize.width + x - entry.x, old = picksOfPicture[i];
    if (old?.background === background && old.terminalBackground === terminalBackground
        && old.pixels.every((color, j) => color === pixels[j]))
        return old.character;
    const character = pickPictureCharacter(pixels, background, terminalBackground);
    picksOfPicture[i] = { pixels, background, terminalBackground, character };
    return character;
}

function blank(cell: Cell): void {
    cell.ch = ' ';
    cell.link = '';
}
