import { Attr, CellBuffer, type Cell } from './buffer.js';
import { MaskSize, pickCharacter, pickPictureCharacter, type PickedCharacter } from './characters.js';
import { CellCombiner } from './combine.js';
import { CellWidth, type Backend, type CharacterEntry, type Entry, type Picture } from './displayList.js';

/** Draws a display list as cells that any terminal can show: text, box-drawing
 *  lines, blocks and braille. */
export const plainBackend: Backend<CellBuffer> = {
    pixelsPerCell: MaskSize,

    draw(list, background) {
        const buffer = new CellBuffer(list.width, list.height);
        const combiner = new CellCombiner(MaskSize, background);
        // The cell to the left, and the character in it
        let left: Cell | undefined, leftEntry: CharacterEntry | undefined;
        for (const [i, entries] of list.cells.entries()) {
            const cell = buffer.cells[i], x = i % list.width, y = Math.floor(i / list.width);
            let entry: CharacterEntry | undefined;
            if (entries) {
                const { pixels, background: bg, character, isFaint } =
                    combiner.combine(entries, x, y);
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
        return buffer;
    },
};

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
