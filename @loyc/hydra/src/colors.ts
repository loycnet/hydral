// Colors as the color editors hold them: a CSS color code such as "#ff8000", or a number 0xTTRRGGBB
// whose top byte is transparency (0 is opaque, 255 invisible), so that 0xFF0000 is opaque red.
// Numbers are unsigned (`>>> 0`). The editors' wheel and bars work in HSL (hue, saturation and
// lightness), plus opacity.

/** A color's hue (0 to 360 degrees), saturation, lightness and opacity (each 0 to 1). */
export interface Hsla {
    h: number;
    s: number;
    l: number;
    a: number;
}

/** Colors chosen so that people with color blindness, especially deuteranopia, see each one at
 *  least slightly differently from the others (from Barreleye's palette of entities): the default
 *  preset colors of `e.ColorChoice`. */
export const colorBlindPresets: readonly string[] = [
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

/** Converts a color number (0xTTRRGGBB) to hue, saturation, lightness and opacity. A gray has hue 0
 *  and saturation 0. */
export function convertColorToHsla(color: number): Hsla {
    const r = (color >> 16 & 255) / 255, g = (color >> 8 & 255) / 255, b = (color & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), range = max - min, l = (max + min) / 2;
    const sector = !range ? 0
        : max === r ? (g - b) / range + (g < b ? 6 : 0) : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return { h: sector * 60, s: range && range / (1 - Math.abs(2 * l - 1)), l, a: 1 - (color >>> 24) / 255 };
}

/** Converts hue (in degrees, any number), saturation, lightness and opacity (0 to 1) to a color
 *  number (0xTTRRGGBB). */
export function convertHslaToColor(hsla: Hsla): number {
    const { s, l, a } = hsla, chroma = s * Math.min(l, 1 - l), h = (hsla.h % 360 + 360) % 360 / 30;
    return (Math.round((1 - a) * 255) << 24 | getChannel(0) << 16 | getChannel(8) << 8 | getChannel(4)) >>> 0;

    // The formula of the CSS Color specification (`hslToRgb`)
    function getChannel(n: number) {
        const k = (n + h) % 12;
        return Math.round(255 * (l - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }
}

/** Whether black text is easier to read than white text on a color, judged by its luma. */
export function isLightColor(color: number): boolean {
    return 299 * (color >> 16 & 255) + 587 * (color >> 8 & 255) + 114 * (color & 255) > 128_000;
}

function formatHex(n: number, digits: number): string {
    return n.toString(16).padStart(digits, '0');
}
