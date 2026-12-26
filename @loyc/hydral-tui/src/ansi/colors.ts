import { getOpacity, mixColors } from '@loyc/hydral';
import { parseColor, type ComputedValue } from '@loyc/hydral/css';

// Colors in the terminal head: numbers 0xTTRRGGBB (see colors.ts in @loyc/hydral). Cells hold opaque
// ones, 0xRRGGBB, or `DefaultColor` for the terminal's own default foreground or background, whose
// value the head may not know. Converting them to escape sequences depends on how many colors the
// terminal shows.

/** How many colors a terminal shows: 24-bit ('truecolor'), the 256 of xterm, or the 16 of its
 *  palette. */
export type ColorDepth = 'truecolor' | 256 | 16;

/** The terminal's default foreground or background color. */
export const DefaultColor = -1;

/** Gets a style value as a color: computed styles hold numbers, and hand-written styles may hold CSS
 *  color strings. Undefined for anything else, such as a keyword the engine does not know. */
export function toColor(value: ComputedValue | undefined): number | undefined {
    const color = typeof value === 'string' ? parseColor(value) : value;
    return typeof color === 'number' ? color : undefined;
}

/** Whether a style value is a color that is not entirely transparent. */
export function isVisibleColor(value: ComputedValue | undefined): boolean {
    return getOpacity(toColor(value) ?? 0xff000000) > 0;
}

/** Mixes `color` over `below` by the color's opacity, giving an opaque color (or `DefaultColor` if
 *  `color` is undefined). `below` may be `DefaultColor`, whose value is `assumed` (the terminal's
 *  background, if known). */
export function blendOver(color: number | undefined, below: number, assumed: number): number {
    return color === undefined ? DefaultColor
        : mixColors((below === DefaultColor ? assumed : below) & 0xffffff, color & 0xffffff, getOpacity(color));
}

/** Gets the SGR parameters that set the foreground (or, with `background`, the background) to a
 *  packed color in the given color depth, such as '38;2;255;0;0'. */
export function getColorParameters(color: number, background: boolean, depth: ColorDepth): string {
    if (color === DefaultColor)
        return background ? '49' : '39';
    if (depth === 'truecolor')
        return `${background ? 48 : 38};2;${getChannels(color).join(';')}`;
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
    const [r, g, b] = getChannels(color);
    let best = 0, bestDistance = Infinity;
    for (let i = 0; i < count; i++) {
        const [r2, g2, b2] = getChannels(palette[i]);
        // Weighted by how sensitive eyes are to each primary
        const distance = 2 * (r - r2) ** 2 + 4 * (g - g2) ** 2 + 3 * (b - b2) ** 2;
        if (distance < bestDistance) {
            best = i;
            bestDistance = distance;
        }
    }
    return best;
}

/** Gets the red, green and blue of a color. */
export function getChannels(color: number): number[] {
    return [color >> 16 & 255, color >> 8 & 255, color & 255];
}
