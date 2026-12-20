import { parseColor, type ComputedValue, type Rgba } from '@holders/core/css';

// Colors as the terminal head stores them in cells: a number 0xRRGGBB, or `defaultColor` for the
// terminal's own default foreground or background, whose value the head may not know. Converting
// them to escape sequences depends on how many colors the terminal shows.

/** How many colors a terminal shows: 24-bit ('truecolor'), the 256 of xterm, or the 16 of its
 *  palette. */
export type ColorDepth = 'truecolor' | 256 | 16;

/** The terminal's default foreground or background color. */
export const defaultColor = -1;

/** Packs a color as 0xRRGGBB, ignoring its alpha. */
export function packRgb(c: { r: number; g: number; b: number }): number {
    return (Math.round(c.r) << 16) | (Math.round(c.g) << 8) | Math.round(c.b);
}

/** Unpacks a color made by `packRgb`. */
export function unpackRgb(color: number): { r: number; g: number; b: number } {
    return { r: (color >> 16) & 255, g: (color >> 8) & 255, b: color & 255 };
}

/** Gets a style value as an Rgba color: computed styles hold Rgba objects, and hand-written styles
 *  may hold CSS color strings. Undefined for anything else, such as `transparent` written as
 *  undefined or a keyword the engine does not know. */
export function toRgba(value: ComputedValue | undefined): Rgba | undefined {
    if (typeof value === 'object')
        return value;
    if (typeof value === 'string') {
        const parsed = parseColor(value);
        return typeof parsed === 'object' ? parsed : undefined;
    }
    return undefined;
}

/** Mixes `color` over `below` by the color's alpha, giving a packed color. `below` may be
 *  `defaultColor`, whose value is `assumed` (the terminal's background, if known). */
export function blendOver(color: Rgba, below: number, assumed: number): number {
    if (color.a >= 1)
        return packRgb(color);
    const base = unpackRgb(below === defaultColor ? assumed : below);
    const a = Math.max(0, color.a);
    return packRgb({ r: color.r * a + base.r * (1 - a), g: color.g * a + base.g * (1 - a),
                     b: color.b * a + base.b * (1 - a) });
}

/** Mixes two packed colors: `amount` 0 gives `a`, 1 gives `b`. */
export function mixColors(a: number, b: number, amount: number): number {
    const x = unpackRgb(a), y = unpackRgb(b);
    return packRgb({ r: x.r + (y.r - x.r) * amount, g: x.g + (y.g - x.g) * amount, b: x.b + (y.b - x.b) * amount });
}

/** Gets whether a packed color is dark, by its perceived brightness. */
export function isDark(color: number): boolean {
    const { r, g, b } = unpackRgb(color);
    return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

/** Gets the SGR parameters that set the foreground (or, with `background`, the background) to a
 *  packed color in the given color depth, such as '38;2;255;0;0'. */
export function getColorParameters(color: number, background: boolean, depth: ColorDepth): string {
    if (color === defaultColor)
        return background ? '49' : '39';
    if (depth === 'truecolor') {
        const { r, g, b } = unpackRgb(color);
        return `${background ? 48 : 38};2;${r};${g};${b}`;
    }
    if (depth === 256)
        return `${background ? 48 : 38};5;${findNearest256(color)}`;
    const index = findNearestIndex(color, palette16, 16);
    return String((index < 8 ? 30 + index : 90 + index - 8) + (background ? 10 : 0));
}

/** The xterm default colors of the 16-color palette, which terminals change with their themes. */
const palette16 = [
    0x000000, 0xcd0000, 0x00cd00, 0xcdcd00, 0x0000ee, 0xcd00cd, 0x00cdcd, 0xe5e5e5,
    0x7f7f7f, 0xff0000, 0x00ff00, 0xffff00, 0x5c5cff, 0xff00ff, 0x00ffff, 0xffffff,
];
const cubeLevels = [0, 95, 135, 175, 215, 255];
/** The colors of xterm's 256-color palette from index 16 on: a 6×6×6 cube, then 24 grays. */
const palette256 = [
    ...cubeLevels.flatMap(r => cubeLevels.flatMap(g => cubeLevels.map(b => (r << 16) | (g << 8) | b))),
    ...Array.from({ length: 24 }, (_, i) => 0x010101 * (8 + 10 * i)),
];
const nearest256 = new Map<number, number>();

function findNearest256(color: number): number {
    let index = nearest256.get(color);
    if (index === undefined) {
        if (nearest256.size > 4096)
            nearest256.clear();
        nearest256.set(color, index = 16 + findNearestIndex(color, palette256, palette256.length));
    }
    return index;
}

function findNearestIndex(color: number, palette: readonly number[], count: number): number {
    const c = unpackRgb(color);
    let best = 0, bestDistance = Infinity;
    for (let i = 0; i < count; i++) {
        const p = unpackRgb(palette[i]);
        // Weighted by how sensitive eyes are to each primary
        const distance = 2 * (c.r - p.r) ** 2 + 4 * (c.g - p.g) ** 2 + 3 * (c.b - p.b) ** 2;
        if (distance < bestDistance) {
            best = i;
            bestDistance = distance;
        }
    }
    return best;
}
