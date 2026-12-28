import { Attr, CellBuffer, type Cell } from './buffer.js';
import { MaskSize, pickCharacter } from './characters.js';
import { CellCombiner } from './combine.js';
import { CellWidth, type Backend, type CharacterEntry } from './displayList.js';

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
            const cell = buffer.cells[i], x = i % list.width;
            let entry: CharacterEntry | undefined;
            if (entries) {
                const { pixels, background: bg, character, isFaint } =
                    combiner.combine(entries, x, Math.floor(i / list.width));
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
                    Object.assign(cell, pickCharacter(pixels, bg, background));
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

function blank(cell: Cell): void {
    cell.ch = ' ';
    cell.link = '';
}
