import { clamp, packColor } from '@loyc/hydral';

import { averageColors, DefaultColor, getChannels } from '../ansi/colors.js';
import type { PixelSize } from './displayList.js';

// Chooses the character that looks most like the pixels of a cell (docs/design/tui-head.md, S4.7).
// Each box-drawing line, block and braille character has one or more masks: pictures of 4 by 8
// pixels, in which the pixels that the character paints are 1. A mask is one number, with the top
// row in its highest bits.

/** The size of the masks. */
export const MaskSize: PixelSize = { width: 4, height: 8 };

/** How far the color of a light box-drawing character moves away from its cell's background, as a
 *  part of the distance between them. A mask shows `│` a quarter of a cell wide, but fonts draw it
 *  thinner, so a line thinner than a pixel would look too faint without this. */
const LightLineBoost = 0.25;

/** The masks of the characters, except braille. Box-drawing lines can also lie a pixel to the right or
 *  below, or both, so those one pixel wide are drawn in the second column and the fourth row. The
 *  others, such as `┃` and `═`, are drawn where the collector puts them. Fonts often lack the
 *  characters of Symbols for Legacy Computing (U+1FB00 and up), such as `▔` and `▁` in one, so they
 *  are left out.
 *
 *  Of masks that match a cell equally well, the first wins. The right eighth comes before the left
 *  one, so that of two equal outlines that want the column between them, the right one gets it. */
const characterMasks: readonly (readonly [ch: string, mask: number])[] = [
    ['▕', 0b0001_0001_0001_0001_0001_0001_0001_0001],
    ['▏', 0b1000_1000_1000_1000_1000_1000_1000_1000],
    ['▔', 0b1111_0000_0000_0000_0000_0000_0000_0000],
    ['▁', 0b0000_0000_0000_0000_0000_0000_0000_1111],
    ['▂', 0b0000_0000_0000_0000_0000_0000_1111_1111],
    ['▃', 0b0000_0000_0000_0000_0000_1111_1111_1111],
    ['▄', 0b0000_0000_0000_0000_1111_1111_1111_1111],
    ['▅', 0b0000_0000_0000_1111_1111_1111_1111_1111],
    ['▆', 0b0000_0000_1111_1111_1111_1111_1111_1111],
    ['▇', 0b0000_1111_1111_1111_1111_1111_1111_1111],
    ['▀', 0b1111_1111_1111_1111_0000_0000_0000_0000],
    ['▌', 0b1100_1100_1100_1100_1100_1100_1100_1100],
    ['▐', 0b0011_0011_0011_0011_0011_0011_0011_0011],
    ['▊', 0b1110_1110_1110_1110_1110_1110_1110_1110],
    ['▘', 0b1100_1100_1100_1100_0000_0000_0000_0000],
    ['▝', 0b0011_0011_0011_0011_0000_0000_0000_0000],
    ['▖', 0b0000_0000_0000_0000_1100_1100_1100_1100],
    ['▗', 0b0000_0000_0000_0000_0011_0011_0011_0011],
    ['▚', 0b1100_1100_1100_1100_0011_0011_0011_0011],
    ['▞', 0b0011_0011_0011_0011_1100_1100_1100_1100],
    ['▛', 0b1111_1111_1111_1111_1100_1100_1100_1100],
    ['▜', 0b1111_1111_1111_1111_0011_0011_0011_0011],
    ['▙', 0b1100_1100_1100_1100_1111_1111_1111_1111],
    ['▟', 0b0011_0011_0011_0011_1111_1111_1111_1111],
    ['─', 0b0000_0000_0000_1111_0000_0000_0000_0000],
    ['│', 0b0100_0100_0100_0100_0100_0100_0100_0100],
    ['┌', 0b0000_0000_0000_0111_0100_0100_0100_0100],
    ['┐', 0b0000_0000_0000_1100_0100_0100_0100_0100],
    ['└', 0b0100_0100_0100_0111_0000_0000_0000_0000],
    ['┘', 0b0100_0100_0100_1100_0000_0000_0000_0000],
    ['├', 0b0100_0100_0100_0111_0100_0100_0100_0100],
    ['┤', 0b0100_0100_0100_1100_0100_0100_0100_0100],
    ['┬', 0b0000_0000_0000_1111_0100_0100_0100_0100],
    ['┴', 0b0100_0100_0100_1111_0000_0000_0000_0000],
    ['┼', 0b0100_0100_0100_1111_0100_0100_0100_0100],
    ['╭', 0b0000_0000_0000_0011_0100_0100_0100_0100],
    ['╮', 0b0000_0000_0000_1000_0100_0100_0100_0100],
    ['╰', 0b0100_0100_0100_0011_0000_0000_0000_0000],
    ['╯', 0b0100_0100_0100_1000_0000_0000_0000_0000],
    ['╱', 0b0001_0001_0010_0010_0100_0100_1000_1000],
    ['╲', 0b1000_1000_0100_0100_0010_0010_0001_0001],
    ['╌', 0b0000_0000_0000_0111_0000_0000_0000_0000],
    ['╎', 0b0000_0100_0100_0100_0000_0100_0100_0100],
    ['━', 0b0000_0000_0000_1111_1111_0000_0000_0000],
    ['┃', 0b0110_0110_0110_0110_0110_0110_0110_0110],
    ['┏', 0b0000_0000_0000_0111_0111_0110_0110_0110],
    ['┓', 0b0000_0000_0000_1110_1110_0110_0110_0110],
    ['┗', 0b0110_0110_0110_0111_0111_0000_0000_0000],
    ['┛', 0b0110_0110_0110_1110_1110_0000_0000_0000],
    ['┣', 0b0110_0110_0110_0111_0111_0110_0110_0110],
    ['┫', 0b0110_0110_0110_1110_1110_0110_0110_0110],
    ['┳', 0b0000_0000_0000_1111_1111_0110_0110_0110],
    ['┻', 0b0110_0110_0110_1111_1111_0000_0000_0000],
    ['╋', 0b0110_0110_0110_1111_1111_0110_0110_0110],
    ['╍', 0b0000_0000_0000_0111_0111_0000_0000_0000],
    ['╏', 0b0000_0110_0110_0110_0000_0110_0110_0110],
    ['┍', 0b0000_0000_0000_0111_0111_0100_0100_0100],
    ['┎', 0b0000_0000_0000_0111_0110_0110_0110_0110],
    ['┑', 0b0000_0000_0000_1100_1100_0100_0100_0100],
    ['┒', 0b0000_0000_0000_1110_0110_0110_0110_0110],
    ['┕', 0b0100_0100_0100_0111_0111_0000_0000_0000],
    ['┖', 0b0110_0110_0110_0111_0000_0000_0000_0000],
    ['┙', 0b0100_0100_0100_1100_1100_0000_0000_0000],
    ['┚', 0b0110_0110_0110_1110_0000_0000_0000_0000],
    ['┝', 0b0100_0100_0100_0111_0111_0100_0100_0100],
    ['┠', 0b0110_0110_0110_0111_0110_0110_0110_0110],
    ['┥', 0b0100_0100_0100_1100_1100_0100_0100_0100],
    ['┨', 0b0110_0110_0110_1110_0110_0110_0110_0110],
    ['┯', 0b0000_0000_0000_1111_1111_0100_0100_0100],
    ['┰', 0b0000_0000_0000_1111_0110_0110_0110_0110],
    ['┷', 0b0100_0100_0100_1111_1111_0000_0000_0000],
    ['┸', 0b0110_0110_0110_1111_0000_0000_0000_0000],
    ['┿', 0b0100_0100_0100_1111_1111_0100_0100_0100],
    ['╂', 0b0110_0110_0110_1111_0110_0110_0110_0110],
    ['║', 0b0101_0101_0101_0101_0101_0101_0101_0101],
    ['╔', 0b0000_0000_0000_0111_0100_0101_0101_0101],
    ['╗', 0b0000_0000_0000_1111_0001_1101_0101_0101],
    ['╚', 0b0101_0101_0101_0101_0100_0111_0000_0000],
    ['╝', 0b0101_0101_0101_1101_0001_1111_0000_0000],
    ['╠', 0b0101_0101_0101_0101_0100_0101_0101_0101],
    ['╣', 0b0101_0101_0101_1101_0001_1101_0101_0101],
    ['╦', 0b0000_0000_0000_1111_0000_1101_0101_0101],
    ['╩', 0b0101_0101_0101_1101_0000_1111_0000_0000],
    ['╬', 0b0101_0101_0101_1101_0000_1101_0101_0101],
    ['╞', 0b0010_0010_0010_0011_0010_0011_0010_0010],
    ['╟', 0b0101_0101_0101_0101_0111_0101_0101_0101],
    ['╡', 0b0010_0010_0010_1110_0010_1110_0010_0010],
    ['╢', 0b0101_0101_0101_0101_1111_0101_0101_0101],
    ['╤', 0b0000_0000_0000_1111_0010_1111_0010_0010],
    ['╥', 0b0000_0000_0000_0000_1111_0101_0101_0101],
    ['╧', 0b0010_0010_0010_1111_0010_1111_0000_0000],
    ['╨', 0b0101_0101_0101_0101_1111_0000_0000_0000],
    ['╪', 0b0010_0010_0010_1111_0010_1111_0010_0010],
    ['═', 0b0000_0000_0000_1111_0000_1111_0000_0000],
];

/** Every mask, without duplicates, with its character. */
const charactersByMask = new Map<number, string>();
for (const [ch, mask] of characterMasks) {
    // Moving a line repeats the first column or row, so that the line still reaches the cell's edge
    const moveRight = (m: number) => (m >>> 1 & 0x77777777) | (m & 0x88888888);
    const moveDown = (m: number) => m >>> 4 | (m & 0xf0000000);
    addMasks(ch, ch < '\u2580' ? [mask, moveRight(mask), moveDown(mask), moveDown(moveRight(mask))] : [mask]);
}
for (let code = 1; code < 256; code++)
    addMasks(String.fromCharCode(0x2800 + code), makeBrailleMasks(code));
/** Every mask. */
export const masks = Int32Array.from(charactersByMask.keys());
/** The character of each of `masks`. */
export const maskCharacters = [...charactersByMask.values()];
/** The number of pixels that each of `masks` paints. */
const maskSizes = Array.from(masks, mask => {
    let size = 0;
    for (let i = 0; i < 32; i++)
        size += mask >>> i & 1;
    return size;
});

function addMasks(ch: string, versions: readonly number[]): void {
    for (const mask of versions) {
        if (!charactersByMask.has(mask | 0))
            charactersByMask.set(mask | 0, ch);
    }
}

/** Makes the masks of a braille character, whose dots (2 across, 4 down) are a pixel big. A dot of a
 *  dotted line can lie on any of the 2 by 2 pixels that a dot of the character stands for. */
function makeBrailleMasks(code: number): number[] {
    // The bit of each dot in the character's code, row by row
    const dots = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];
    // Its pixel is the top left one of the four, so moving the dots pushes none out of the cell
    const mask = dots.reduce((bits, dot, i) =>
        code & dot ? bits | getBit((i >> 1) * 2 * MaskSize.width + i % 2 * 2) : bits, 0);
    return [mask, mask >>> 1, mask >>> 4, mask >>> 5];
}

const lightLines = new Set('─│┌┐└┘├┤┬┴┼╭╮╰╯╌╎╱╲');

/** A character that shows a cell's pixels. */
export interface PickedCharacter {
    ch: string;
    fg: number;
    bg: number;
}

/** Picks a character and its two colors for the pixels of a cell, not all equal: opaque colors, or
 *  `DefaultColor` for the terminal's background, whose color is `terminalBackground`. If some pixels
 *  have the color `background`, that is the cell's background color, and the character shows the rest. */
export function pickCharacter(pixels: readonly number[], background: number, terminalBackground: number)
    : PickedCharacter {
    return colorCharacter(findMask(pixels, background, terminalBackground), pixels, background, terminalBackground);
}

/** Gives the character of a mask the average colors of the pixels that it paints and of the others. But if
 *  one of the others (or more than half of them, if `averagesMore`) is `background`, that is the cell's. */
function colorCharacter(index: number, pixels: readonly number[], background: number, terminalBackground: number,
                        averagesMore = false): PickedCharacter {
    const ch = maskCharacters[index];
    const isPainted = (pixel: number) => (masks[index] & getBit(pixel)) !== 0;
    const painted = pixels.filter((_, i) => isPainted(i)), rest = pixels.filter((_, i) => !isPainted(i));
    const backgroundCount = rest.filter(color => color === background).length;
    const bg = backgroundCount * 2 > (averagesMore ? rest.length : 0) ? background : averageColors(rest, terminalBackground);
    let fg = averageColors(painted, terminalBackground);
    if (lightLines.has(ch)) {
        const behind = getChannels(bg === DefaultColor ? terminalBackground : bg);
        const [r, g, b] = getChannels(fg).map((c, i) => clamp(c + (c - behind[i]) * LightLineBoost, 0, 255));
        fg = packColor(r, g, b);
    }
    return { ch, fg, bg };
}

/** Picks a character and its two colors for the pixels of a cell with a picture. Such a cell often has
 *  three colors or more, such as an outline between two areas. `findMask` sees only brightness, so there
 *  it may split an area of medium brightness anywhere. So if another mask divides the pixels into two
 *  parts of much more even color, this picks that one. */
export function pickPictureCharacter(pixels: readonly number[], background: number, terminalBackground: number)
    : PickedCharacter {
    const channels = pixels.map(color => getChannels(color === DefaultColor ? terminalBackground : color));
    const totals = channelSums.map((sums, c) => {
        fillByteSums(sums, i => channels[i][c]);
        return channels.reduce((sum, channel) => sum + channel[c], 0);
    });
    const squares = channels.reduce((sum, [r, g, b]) => sum + r * r + g * g + b * b, 0);
    const first = findMask(pixels, background, terminalBackground);
    let index = first, limit = getError(first) / MinGain;
    for (let i = 0; i < masks.length; i++) {
        const error = getError(i);
        if (error < limit - 0.01) {
            index = i;
            limit = error;
        }
    }
    return colorCharacter(index, pixels, background, terminalBackground, index !== first);

    /** Gets the sum of the squared distances from the pixels to the average color of their part. */
    function getError(i: number): number {
        // (This runs for every mask, so it has no inner loop)
        const mask = masks[i], size = maskSizes[i];
        const r = sumBits(redSums, mask), g = sumBits(greenSums, mask), b = sumBits(blueSums, mask);
        const r2 = totals[0] - r, g2 = totals[1] - g, b2 = totals[2] - b;
        return squares - (r * r + g * g + b * b) / size - (r2 * r2 + g2 * g2 + b2 * b2) / (pixels.length - size);
    }
}

/** How many times smaller another mask's error must be to replace the one that `findMask` found. */
const MinGain = 1.25;
const channelSums = [0, 1, 2].map(() => new Float64Array(4 * 256)), [redSums, greenSums, blueSums] = channelSums;

/** The mask that `findMask` found for each pattern of two colors. */
const masksByPattern = new Map<number, number>();

/** Finds the mask nearest to a cell's pixels (see `pickCharacter`); returns its index in `masks`. */
function findMask(pixels: readonly number[], background: number, terminalBackground: number): number {
    const canSwap = !pixels.includes(background), other = pixels.find(color => color !== pixels[0])!;
    if (pixels.some(color => color !== pixels[0] && color !== other))
        return findNearestMask(getBrightness(pixels, background, terminalBackground), canSwap);
    // Most cells have two colors. Then the choice depends only on which pixels have which color
    const [isFirstBright] = getBrightness([pixels[0], other], background, terminalBackground);
    const bright = isFirstBright ? pixels[0] : other;
    const pattern = pixels.reduce((bits, color, i) => color === bright ? bits | getBit(i) : bits, 0);
    const key = (pattern >>> 0) + (canSwap ? 2 ** 32 : 0);
    let index = masksByPattern.get(key);
    if (index === undefined) {
        index = findNearestMask(pixels.map(color => color === bright ? 1 : 0), canSwap);
        masksByPattern.set(key, index);
    }
    return index;
}

/** Finds the mask nearest to pixels of brightness 0 to 1 or, if `canSwap` and only if that is nearer,
 *  to their inverse, which its character shows with its two colors swapped. Returns its index in
 *  `masks`.
 *
 *  The error of a mask is the sum of |mask - brightness| over the pixels, but at pixels on an edge of
 *  the mask's shape, up to `EdgeTolerance` of it is forgiven. */
export function findNearestMask(brightness: readonly number[], canSwap: boolean): number {
    // Without tolerance, the error is the sum of all brightnesses plus 1 - 2 * brightness for each 1
    // in the mask, and the error of the inverse is the number of pixels minus that
    const total = brightness.reduce((sum, value) => sum + value, 0);
    fillByteSums(errorSums, i => 1 - 2 * brightness[i]);
    fillByteSums(darkSums, i => Math.min(1 - brightness[i], EdgeTolerance));
    fillByteSums(brightSums, i => Math.min(brightness[i], EdgeTolerance));
    let best = 0, bestError = Infinity;
    for (let i = 0; i < masks.length; i++) {
        const mask = masks[i], edges = getEdges(mask), on = mask & edges, off = edges & ~mask;
        const error = total + sumBits(errorSums, mask);
        let nearest = error - sumBits(darkSums, on) - sumBits(brightSums, off);
        if (canSwap) {
            const inverse = brightness.length - error - sumBits(brightSums, on) - sumBits(darkSums, off);
            nearest = Math.min(nearest, inverse + SwapPenalty);
        }
        if (nearest < bestError - RoundingError) {
            best = i;
            bestError = nearest;
        }
    }
    return best;
}

/** How much of a pixel's error is forgiven at the edges of a mask's shapes. */
const EdgeTolerance = 0.25;
const RoundingError = 1e-9, SwapPenalty = 1e-6;

/** Gets the pixels of a mask that are beside one with the other value. */
export function getEdges(mask: number): number {
    return ((mask ^ mask >>> 1) & 0x77777777) | ((mask ^ mask << 1) & 0xeeeeeeee)
        | ((mask ^ mask >>> 4) & 0x0fffffff) | ((mask ^ mask << 4) & 0xfffffff0);
}

// Tables with which `sumBits` adds up a weight for each 1 in a mask, a byte at a time: the sums for
// the 256 values of the highest byte, then of the next...
const errorSums = new Float64Array(4 * 256), darkSums = new Float64Array(4 * 256);
const brightSums = new Float64Array(4 * 256);

function fillByteSums(sums: Float64Array, getWeight: (pixel: number) => number): void {
    for (let i = 0; i < 32; i++) {
        const start = (i >> 3) * 256, bit = 128 >> i % 8, weight = getWeight(i);
        // Add this pixel to the sums of the pixels before it in the byte
        for (let byte = start; byte < start + 256; byte += bit * 2)
            sums[byte + bit] = sums[byte] + weight;
    }
}

function sumBits(sums: Float64Array, bits: number): number {
    return sums[bits >>> 24] + sums[256 + (bits >>> 16 & 255)] + sums[512 + (bits >>> 8 & 255)]
        + sums[768 + (bits & 255)];
}

/** Gets how bright each pixel looks, from 0 for the darkest to 1 for the brightest. If some have the
 *  color `background`, gets instead how much each one's brightness differs from that, from 0 to 1. */
function getBrightness(pixels: readonly number[], background: number, terminalBackground: number): number[] {
    const base = pixels.includes(background) ? background : undefined;
    return scale((r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b) ?? scale((r, g, b) => (r + g + b) / 3)
        ?? pixels.map(color => color === (base ?? pixels[0]) ? 0 : 1);

    /** Returns undefined if the values hardly differ. */
    function scale(getValue: (r: number, g: number, b: number) => number): number[] | undefined {
        const measure = (color: number) => {
            const [r, g, b] = getChannels(color === DefaultColor ? terminalBackground : color);
            return getValue(r, g, b);
        };
        const values = pixels.map(measure), zero = base === undefined ? Math.min(...values) : measure(base);
        const distances = values.map(value => Math.abs(value - zero)), max = Math.max(...distances);
        return max > 0.5 ? distances.map(distance => distance / max) : undefined;
    }
}

/** Gets the bit of a pixel in a mask. */
export function getBit(pixel: number): number {
    return 1 << 31 - pixel;
}
