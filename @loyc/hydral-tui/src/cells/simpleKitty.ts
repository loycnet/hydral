import type { deflateSync } from 'node:zlib';

import { DefaultColor } from '../ansi/colors.js';
import { deleteImage, moveTo, placeImage, sendImage } from '../ansi/sequences.js';
import { Attr, CellBuffer } from './buffer.js';
import { isSameCell } from './diff.js';
import type { Backend, DisplayList, PixelSize } from './displayList.js';
import { drawCells } from './plainBackend.js';

// Shows pictures as images in terminals with the kitty graphics protocol, behind the text
// (docs/design/tui-head.md, S4.7). All pictures are parts of one image of the screen, which is
// transparent in every cell without a picture. It is sent in strips of `StripRows` rows.

/** How many rows of cells a strip has (the last one of the screen may have fewer). */
export const StripRows = 4;

/** The image id of the first strip; the others follow. An arbitrary number, so that other programs'
 *  images in the terminal are unlikely to have it. */
const FirstImageId = 0x48790000;

/** Cells with the pictures behind them. */
class PictureBuffer extends CellBuffer {
    /** The pixels of each cell that shows a picture, by y * width + x: opaque colors, or
     *  `DefaultColor` where the terminal's background shows. */
    readonly pictures = new Map<number, readonly number[]>();
}

/** Draws cells without a picture as `plainBackend` does, and pictures as images. It remembers what
 *  one terminal shows, so each terminal needs its own. */
export class SimpleKitty implements Backend<CellBuffer> {
    readonly pixelsPerCell: PixelSize;
    /** The size of a cell in pixels as the terminal reports it, if it does. */
    cellSize: PixelSize | undefined;
    /** The RGBA pixels of each strip that the terminal has, by its number from the top. */
    private readonly strips = new Map<number, Uint8Array>();

    /** Cells get `cellWidth` by twice as many pixels. Without `deflate`, pixels are not compressed. */
    constructor(cellWidth = 5, private readonly deflate?: typeof deflateSync) {
        const width = Math.max(1, Math.round(cellWidth));
        this.pixelsPerCell = { width, height: 2 * width };
    }

    draw(list: DisplayList, background: number): CellBuffer {
        const buffer = new PictureBuffer(list.width, list.height);
        drawCells(list, background, buffer, { size: this.pixelsPerCell, pixels: buffer.pictures });
        return buffer;
    }

    /** Gets the escape sequences that change the images from those of the last call to those of
     *  `next`, for writing after the cells that differ from `previous`. Without `previous`, it sends
     *  all images again. Row 0 of the buffers is the screen's row `top`. */
    updateImages(previous: CellBuffer | undefined, next: CellBuffer, top = 0): string {
        const count = Math.ceil(next.height / StripRows);
        let out = '';
        for (let i = 0; i < count; i++) {
            const pixels = this.composeStrip(next, i), id = FirstImageId + i;
            if (pixels) {
                const y = i * StripRows, rows = Math.min(StripRows, next.height - y);
                const place = { id, columns: next.width, rows }, old = previous && this.strips.get(i);
                if (!old || !isEqual(old, pixels)) {
                    const size = this.getSentPixelsPerCell(), { width, height } = size;
                    const resized = resize(pixels, next.width, this.pixelsPerCell, size);
                    out += moveTo(top + y, 0) + sendImage(this.deflate?.(resized) ?? resized, {
                        ...place, width: next.width * width, height: rows * height, isCompressed: !!this.deflate,
                    });
                    this.strips.set(i, pixels);
                } else if (hasChangedCells(previous, next, y, rows)) {
                    // A terminal may remove the part of an image that is in a cell when the cell is written
                    out += moveTo(top + y, 0) + placeImage(place);
                }
            } else if (this.strips.delete(i))
                out += deleteImage(id);
        }
        return out + this.deleteImages(count);
    }

    /** Gets the escape sequences that delete the images of the strips from number `first` on. */
    deleteImages(first = 0): string {
        const old = [...this.strips.keys()].filter(i => i >= first);
        for (const i of old)
            this.strips.delete(i);
        return old.map(i => deleteImage(FirstImageId + i)).join('');
    }

    /** Gets the smallest size of a cell in a sent image that has at least `pixelsPerCell.width` columns and
     *  exactly the aspect ratio of `cellSize`. With another one, kitty would leave gaps around a strip. */
    private getSentPixelsPerCell(): PixelSize {
        const { cellSize, pixelsPerCell } = this;
        if (!cellSize)
            return pixelsPerCell;
        const divisor = getCommonDivisor(cellSize.width, cellSize.height);
        const width = cellSize.width / divisor, scale = Math.ceil(pixelsPerCell.width / width);
        return { width: width * scale, height: cellSize.height / divisor * scale };
    }

    /** Gets the RGBA pixels of a strip, or undefined if it has no pictures. */
    private composeStrip(buffer: CellBuffer, strip: number): Uint8Array | undefined {
        const { width, height } = this.pixelsPerCell, start = strip * StripRows * buffer.width;
        const end = Math.min(start + StripRows * buffer.width, buffer.cells.length);
        let result: Uint8Array | undefined;
        for (let i = start; buffer instanceof PictureBuffer && i < end; i++) {
            const pixels = buffer.pictures.get(i), { bg, attrs } = buffer.cells[i];
            // The selection, for one, inverts cells after `draw`; the image would hide their background
            if (pixels && bg === DefaultColor && !(attrs & Attr.Inverse)) {
                result ??= new Uint8Array((end - start) * width * height * 4);
                const x = (i - start) % buffer.width, y = Math.floor((i - start) / buffer.width);
                for (const [j, color] of pixels.entries()) {
                    if (color !== DefaultColor) {
                        const row = y * height + Math.floor(j / width);
                        const at = 4 * ((row * buffer.width + x) * width + j % width);
                        result[at] = color >> 16;
                        result[at + 1] = color >> 8;
                        result[at + 2] = color;
                        result[at + 3] = 255;
                    }
                }
            }
        }
        return result;
    }
}

/** Resizes the RGBA pixels of a strip `columns` cells wide by repeating or leaving out pixels. `from` and
 *  `to` are the sizes of a cell. */
function resize(pixels: Uint8Array, columns: number, from: PixelSize, to: PixelSize): Uint8Array {
    if (from.width === to.width && from.height === to.height)
        return pixels;
    const source = new Uint32Array(pixels.buffer), sourceWidth = columns * from.width, width = columns * to.width;
    const height = source.length / sourceWidth / from.height * to.height, result = new Uint32Array(width * height);
    for (let y = 0; y < height; y++) {
        const row = Math.floor((y + 0.5) * from.height / to.height) * sourceWidth;
        for (let x = 0; x < width; x++)
            result[y * width + x] = source[row + Math.floor((x + 0.5) * from.width / to.width)];
    }
    return new Uint8Array(result.buffer);
}

function getCommonDivisor(a: number, b: number): number {
    return b ? getCommonDivisor(b, a % b) : a;
}

function isEqual(a: Uint8Array, b: Uint8Array): boolean {
    return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

/** Whether `diffFrames` writes any cell in the `rows` rows from row `y`. */
function hasChangedCells(previous: CellBuffer | undefined, next: CellBuffer, y: number, rows: number): boolean {
    return previous?.width !== next.width || previous.height !== next.height
        || next.cells.slice(y * next.width, (y + rows) * next.width)
            .some((cell, i) => !isSameCell(cell, previous.cells[y * next.width + i]));
}
