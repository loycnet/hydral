import { clamp } from './numbers.js';

// Colors as numbers 0xTTRRGGBB, whose top byte is transparency (0 is opaque, 255 invisible), so that
// 0xFF0000 is opaque red. Numbers are unsigned (`>>> 0`). The style engine computes such colors, and
// the color editors hold them, or CSS color codes such as "#ff8000". The editors' wheel and bars
// work in HSL (hue, saturation and lightness), plus opacity.

/** A color's hue (0 to 360 degrees), saturation, lightness and opacity (each 0 to 1). */
export interface Hsla {
    h: number;
    s: number;
    l: number;
    a: number;
}

/** A part of a color that a ColorBar shows: hue (0 to 360 degrees), saturation, lightness or
 *  opacity (0 to 1), as in CSS's `hsl()`. */
export type ColorChannel = 'hue' | 'saturation' | 'lightness' | 'opacity';

/** Colors chosen so that people with color blindness, especially deuteranopia, see each one at
 *  least slightly differently from the others (from Barreleye's palette of entities): the default
 *  preset colors of `e.ColorChoice`. */
export const ColorBlindPresets: readonly string[] = [
    '#969696', '#ffffff', '#ffff00', '#ffa028', '#e00000', '#b000ff',
    '#000000', '#4b4b4b', '#00ff80', '#00a0ff', '#004060', '#6048a0',
];

/** Parses a CSS color code, #rgb, #rgba, #rrggbb or #rrggbbaa (whose last byte is alpha, or
 *  opacity), into a color number (0xTTRRGGBB). Returns undefined for other text. */
export function parseColorCode(code: string): number | undefined {
    const match = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(code.trim());
    if (match) {
        const digits = match[1].length < 6 ? match[1].replace(/./g, '$&$&') : match[1];
        const rgba = parseInt(digits.length === 6 ? digits + 'ff' : digits, 16);
        return ((rgba >>> 8) | (255 - (rgba & 255)) << 24) >>> 0;
    }
    return undefined;
}

/** Formats a color number (0xTTRRGGBB) as a CSS color code: #rrggbb if it is opaque, else
 *  #rrggbbaa. */
export function formatColorCode(color: number): string {
    const transparency = color >>> 24;
    return '#' + formatHex(color & 0xffffff, 6) + (transparency ? formatHex(255 - transparency, 2) : '');
}

/** Gets the value of a CSS property as CSS understands it: a number in a color property, such as
 *  `borderColor: 0xff0000`, becomes a color code, and other values stay as they are. */
export function formatIfColor<T>(property: string, value: T): T | string {
    return typeof value === 'number' && /^(?!--).*color$/i.test(property) ? formatColorCode(value) : value;
}

/** Makes a color number (0xTTRRGGBB) from red, green and blue (0 to 255, which it rounds) and
 *  opacity (0 to 1). */
export function packColor(r: number, g: number, b: number, opacity = 1): number {
    return ((255 - Math.round(opacity * 255)) << 24 | Math.round(r) << 16 | Math.round(g) << 8 | Math.round(b)) >>> 0;
}

/** Mixes two color numbers in sRGB with premultiplied alpha, as CSS's `color-mix()` does: an
 *  `amount` of 0 gives `a` and 1 gives `b`. */
export function mixColors(a: number, b: number, amount: number): number {
    const weightA = (1 - amount) * getOpacity(a), weightB = amount * getOpacity(b), opacity = weightA + weightB;
    return packColor(mixChannel(16), mixChannel(8), mixChannel(0), opacity);

    function mixChannel(shift: number) {
        return opacity && ((a >> shift & 255) * weightA + (b >> shift & 255) * weightB) / opacity;
    }
}

/** Gets the opacity of a color number, from 0 (invisible) to 1. */
export function getOpacity(color: number): number {
    return 1 - (color >>> 24) / 255;
}

/** Converts a color number (0xTTRRGGBB) to hue, saturation, lightness and opacity. A gray has hue 0
 *  and saturation 0. */
export function convertColorToHsla(color: number): Hsla {
    const r = (color >> 16 & 255) / 255, g = (color >> 8 & 255) / 255, b = (color & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), range = max - min, l = (max + min) / 2;
    const sector = !range ? 0
        : max === r ? (g - b) / range + (g < b ? 6 : 0) : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return { h: sector * 60, s: range && range / (1 - Math.abs(2 * l - 1)), l, a: getOpacity(color) };
}

/** Converts hue (in degrees, any number), saturation, lightness and opacity (0 to 1) to a color
 *  number (0xTTRRGGBB). */
export function convertHslaToColor(hsla: Hsla): number {
    const { s, l, a } = hsla, chroma = s * Math.min(l, 1 - l), h = (hsla.h % 360 + 360) % 360 / 30;
    return packColor(getChannel(0), getChannel(8), getChannel(4), a);

    // The formula of the CSS Color specification (`hslToRgb`)
    function getChannel(n: number) {
        const k = (n + h) % 12;
        return 255 * (l - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    }
}

/** Whether black text is easier to read than white text on a color, judged by its luma. */
export function isLightColor(color: number): boolean {
    return 299 * (color >> 16 & 255) + 587 * (color >> 8 & 255) + 114 * (color & 255) > 128_000;
}

function formatHex(n: number, digits: number): string {
    return n.toString(16).padStart(digits, '0');
}

/** Gets a channel of a color as a fraction of its range (0 to 1). */
export function getColorChannel(color: Hsla, channel: ColorChannel): number {
    return color[channelKeys[channel]] / (channel === 'hue' ? 360 : 1);
}

/** Gets a color with one channel replaced by a fraction of its range, clamped to 0 to 1. */
export function replaceColorChannel(color: Hsla, channel: ColorChannel, fraction: number): Hsla {
    const clamped = clamp(fraction, 0, 1);
    return { ...color, [channelKeys[channel]]: channel === 'hue' ? clamped * 360 : clamped };
}

const channelKeys = { hue: 'h', saturation: 's', lightness: 'l', opacity: 'a' } as const;
