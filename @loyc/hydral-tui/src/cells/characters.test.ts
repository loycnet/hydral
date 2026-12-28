// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { DefaultColor } from '../ansi/colors.js';
import { findNearestMask, getBit, getEdges, maskCharacters, masks, pickCharacter } from './characters.js';

const White = 0xffffff, Black = 0, Gray = 0x808080;

describe('character picker', () => {
    test('every mask selects its own character, unswapped, on any background', () => {
        const wrong: string[] = [];
        for (const [i, mask] of masks.entries()) {
            for (const background of [Black, DefaultColor]) {
                const { ch, bg } = pickCharacter(getPixels(mask, White, Black), background, Black);
                if (ch !== maskCharacters[i] || bg !== Black)
                    wrong.push(`${maskCharacters[i]} → ${ch}`);
            }
        }
        expect(wrong).toEqual([]);
        expect(masks.length).toBeGreaterThan(1200);
        expect(new Set(masks).size).toBe(masks.length);
    });

    test('has only box-drawing lines, blocks and braille, since few fonts have U+1FB00 and up', () => {
        // Box drawing, blocks (up to the quadrants) and braille
        expect(maskCharacters.filter(ch => !/^[\u2500-\u259f\u2800-\u28ff]$/.test(ch))).toEqual([]);
    });

    test('lines keep their character a pixel to the right and below, but blocks do not move', () => {
        const column = [2, 3].map(x => pickCharacter(paint(px => px === x - 1), Black, Black).ch);
        const row = [3, 4].map(y => pickCharacter(paint((_, py) => py === y), Black, Black).ch);
        expect([column, row]).toEqual([['│', '│'], ['─', '─']]);
        expect(pickCharacter(paint(x => x === 0), Black, Black).ch).toBe('▏');
        expect(pickCharacter(paint((_, y) => y === 7), Black, Black).ch).toBe('▁');
    });

    test('dashes and dots are told apart from solid lines', () => {
        const pick = (isPainted: (x: number, y: number) => boolean) =>
            pickCharacter(paint(isPainted), Black, Black).ch;
        expect([pick((_, y) => y === 3), pick(x => x === 2)]).toEqual(['─', '│']);
        expect(pick((x, y) => y === 3 && x !== 0)).toBe('╌');
        expect(pick((x, y) => x === 2 && y % 4 !== 0)).toBe('╎');
        expect(pick((x, y) => y === 3 && x % 2 === 1)).toBe('⠒');
        expect(pick((x, y) => x === 2 && y % 2 === 0)).toBe('⢸');
    });

    test('colors: swapped only where that is nearer, and never where the background shows', () => {
        // The lower seven eighths of a cell have a character, but the upper seven only as its inverse
        const upper = getPixels(0b1111_1111_1111_1111_1111_1111_1111_0000, White, Gray);
        expect(pickCharacter(upper, Black, Black)).toEqual({ ch: '▁', fg: Gray, bg: White });
        expect(pickCharacter(upper, Gray, Black).bg).toBe(Gray);
        // `▀` and `▄` match equally well, and need no swap
        const half = getPixels(0b1111_1111_1111_1111_0000_0000_0000_0000, White, Gray);
        expect(pickCharacter(half, Black, Black)).toEqual({ ch: '▀', fg: White, bg: Gray });
    });

    test('a light line moves a quarter further away from its background, but not a heavy one or a block', () => {
        const getColors = (mask: number, color: number, background: number) => {
            const { fg, bg } = pickCharacter(getPixels(mask, color, background), background, 0x101010);
            return [fg, bg];
        };
        const light = 0b0000_0000_0000_1111_0000_0000_0000_0000, heavy = 0b0000_0000_0000_1111_1111_0000_0000_0000;
        expect(getColors(light, 0x404040, Black)).toEqual([0x505050, Black]);
        expect(getColors(light, 0xc0c0c0, White)).toEqual([0xb0b0b0, White]);
        expect(getColors(light, 0x505050, DefaultColor)).toEqual([0x606060, DefaultColor]);
        expect(getColors(light, 0xf0f0f0, Black)).toEqual([White, Black]);
        expect(getColors(heavy, 0x404040, Black)).toEqual([0x404040, Black]);
        expect(getColors(0b1111, 0x404040, Black)).toEqual([0x404040, Black]);
    });

    test('the fast search finds a mask as near as a pixel by pixel comparison does', () => {
        const random = makeRandom(1);
        for (let n = 0; n < 150; n++) {
            // Random brightnesses, and a random mask with noise
            const mask = masks[Math.floor(random() * masks.length)], noise = random();
            const pixels = Array.from({ length: 32 }, (_, i) =>
                n % 2 ? random() : (mask & getBit(i) ? 1 - noise * random() : noise * random()));
            for (const canSwap of [false, true]) {
                const best = Math.min(...Array.from(masks, m => measureError(m, pixels, canSwap)));
                expect(measureError(masks[findNearestMask(pixels, canSwap)], pixels, canSwap)).toBeCloseTo(best, 5);
            }
        }
    });

    test('the edges of a mask are the pixels beside one with another value', () => {
        const random = makeRandom(2);
        for (const mask of [0, -1, 1, 1 << 31, ...Array.from({ length: 50 }, () => random() * 2 ** 32 | 0)]) {
            const expected = paint((x, y) => isEdge(mask, x, y));
            expect(getPixels(getEdges(mask), White, Black)).toEqual(expected);
        }
    });
});

/** The error that `findNearestMask` minimizes, computed plainly. */
function measureError(mask: number, brightness: readonly number[], canSwap: boolean): number {
    const measure = (isSwapped: boolean) => brightness.reduce((sum, value, i) => {
        const error = Math.abs((getPixel(mask, i % 4, i >> 2) !== isSwapped ? 1 : 0) - value);
        return sum + (isEdge(mask, i % 4, i >> 2) ? Math.max(0, error - 0.25) : error);
    }, 0);
    return canSwap ? Math.min(measure(false), measure(true)) : measure(false);
}

function isEdge(mask: number, x: number, y: number): boolean {
    return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) =>
        nx >= 0 && nx < 4 && ny >= 0 && ny < 8 && getPixel(mask, nx, ny) !== getPixel(mask, x, y));
}

function getPixel(mask: number, x: number, y: number): boolean {
    return (mask & getBit(y * 4 + x)) !== 0;
}

function getPixels(mask: number, one: number, zero: number): number[] {
    return Array.from({ length: 32 }, (_, i) => mask & getBit(i) ? one : zero);
}

/** Makes white pixels where `isPainted`, on black. */
function paint(isPainted: (x: number, y: number) => boolean): number[] {
    return Array.from({ length: 32 }, (_, i) => isPainted(i % 4, i >> 2) ? White : Black);
}

/** Makes a generator of repeatable numbers from 0 to 1 (a linear congruential one). */
function makeRandom(seed: number): () => number {
    return () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
}
