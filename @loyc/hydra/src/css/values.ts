import type { Length, Rgba } from './types.js';

/** Sizes that relative lengths refer to, in pixels. */
export interface LengthContext {
    /** For `em`. */
    readonly fontSize: number;
    /** For `rem`. */
    readonly rootFontSize: number;
    /** For `vw` and `dvw`. */
    readonly viewportWidth: number;
    /** For `vh` and `dvh`. */
    readonly viewportHeight: number;
}

/** The result of `min()`, `max()` or `clamp()` when it mixes percentages with absolute lengths, so
 *  that it cannot be computed before layout. Width and height turn it into a size plus a minimum
 *  and maximum size. */
export interface BoundedLength {
    readonly value: Length;
    readonly min?: Length;
    readonly max?: Length;
}

const numberPattern = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const lengthPattern = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|em|rem|vw|vh|dvw|dvh|%)?$/i;
const mathFunctionPattern = /^(min|max|clamp)\(([^]*)\)$/i;

/** Parses a plain number such as `'1.5'`. */
export function parseNumber(text: string): number | undefined {
    const trimmed = text.trim();
    const value = Number(trimmed);
    return numberPattern.test(trimmed) && Number.isFinite(value) ? value : undefined;
}

/** Parses a length in px, em, rem, vw, vh, dvw, dvh or %, or a `min()`, `max()` or `clamp()` of
 *  lengths. Returns pixels as a number, or a percentage as text such as `'50%'` unless `percentOf`
 *  is given to convert percentages to pixels. */
export function parseLength(text: string, context: LengthContext, percentOf?: number)
    : Length | BoundedLength | undefined {
    const trimmed = text.trim();
    const math = mathFunctionPattern.exec(trimmed);
    if (math) {
        const args = splitTopLevel(math[2], ',').map(arg => parseLength(arg, context, percentOf));
        return args.every(isLength) ? combineLengths(math[1].toLowerCase(), args) : undefined;
    } else {
        const match = lengthPattern.exec(trimmed);
        return match ? toLength(Number(match[1]), (match[2] ?? '').toLowerCase(), context, percentOf) : undefined;
    }
}

/** Parses a CSS color: hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `color-mix(in srgb, ...)`,
 *  a named color, `transparent`, or `currentColor`, which is returned as `'currentcolor'` because
 *  its value depends on the node. */
export function parseColor(text: string): Rgba | 'currentcolor' | undefined {
    const lower = text.trim().toLowerCase();
    const colorFunction = /^(rgba?|hsla?)\(([^]*)\)$/.exec(lower);
    return lower === 'currentcolor' ? 'currentcolor'
        : lower === 'transparent' ? { r: 0, g: 0, b: 0, a: 0 }
        : lower.startsWith('#') ? parseHexColor(lower.slice(1))
        : colorFunction ? parseColorFunction(colorFunction[1], colorFunction[2])
        : lower.startsWith('color-mix(') && lower.endsWith(')') ? parseColorMix(lower.slice(10, -1))
        : parseHexColor(getNamedColors().get(lower) ?? '');
}

/** Splits text at commas or whitespace that are not inside parentheses. Commas keep empty parts;
 *  whitespace does not. */
export function splitTopLevel(text: string, separator: ',' | ' '): string[] {
    const parts: string[] = [];
    let depth = 0, start = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            i = findClosingQuote(text, i);
        } else if (ch === '(' || ch === ')') {
            depth += ch === '(' ? 1 : -1;
        } else if (depth === 0 && (separator === ',' ? ch === ',' : /\s/.test(ch))) {
            parts.push(text.slice(start, i));
            start = i + 1;
        }
    }
    parts.push(text.slice(start));
    return separator === ',' ? parts.map(part => part.trim()) : parts.filter(part => part !== '');
}

/** Replaces each `var(--name)` or `var(--name, fallback)` with the custom property's value, or with
 *  the fallback if `getVar` returns undefined. Returns undefined if a variable without a fallback
 *  is missing. This text parser does not preserve CSS token boundaries between substitutions and
 *  literal text; use a whole length variable rather than `var(--number)px`. */
export function substituteVars(text: string, getVar: (name: string) => string | undefined): string | undefined {
    let result = '', position = 0;
    for (const { start, end, body } of findVarFunctions(text)) {
        const value = end < 0 ? undefined : resolveVar(body, getVar);
        if (value === undefined)
            return undefined;
        result += text.slice(position, start) + value;
        position = end + 1;
    }
    return result + text.slice(position);
}

/** Lists custom properties referenced by `var()`, including references inside unused fallbacks.
 *  The engine uses every reference when detecting custom-property dependency cycles. */
export function getVarReferences(text: string): string[] {
    return [...findVarFunctions(text)].flatMap(({ body }) => {
        const [name, ...fallback] = splitTopLevel(body, ',');
        return [name, ...getVarReferences(fallback.join(','))];
    });
}

/** Resolves the inside of `var(...)`: a custom property name, optionally followed by a comma and a
 *  fallback value. */
function resolveVar(inner: string, getVar: (name: string) => string | undefined): string | undefined {
    const [name, ...fallback] = splitTopLevel(inner, ',');
    return /^--[\w-]+$/.test(name)
        ? getVar(name) ?? (fallback.length ? substituteVars(fallback.join(', '), getVar) : undefined) : undefined;
}

/** Finds whole `var()` functions, leaving strings and longer function names untouched. */
function* findVarFunctions(text: string): Generator<{ start: number; end: number; body: string }> {
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '"' || text[i] === "'") {
            i = findClosingQuote(text, i);
        } else if (text.slice(i, i + 4).toLowerCase() === 'var(' && !/[\w-]/.test(text[i - 1] ?? '')) {
            const end = findClosingParenthesis(text, i + 3);
            yield { start: i, end, body: end < 0 ? '' : text.slice(i + 4, end) };
            i = end < 0 ? text.length : end;
        }
    }
}

function findClosingParenthesis(text: string, openIndex: number): number {
    let depth = 0;
    for (let i = openIndex; i < text.length; i++) {
        if (text[i] === '"' || text[i] === "'")
            i = findClosingQuote(text, i);
        else
            depth += text[i] === '(' ? 1 : text[i] === ')' ? -1 : 0;
        if (depth === 0)
            return i;
    }
    return -1;
}

function findClosingQuote(text: string, start: number): number {
    for (let i = start + 1; i < text.length; i++) {
        if (text[i] === '\\')
            i++;
        else if (text[i] === text[start])
            return i;
    }
    return text.length;
}

function toLength(n: number, unit: string, context: LengthContext, percentOf?: number): Length | undefined {
    if (!Number.isFinite(n))
        return undefined;
    switch (unit) {
        case 'px': return n;
        case 'em': return n * context.fontSize;
        case 'rem': return n * context.rootFontSize;
        case 'vw': case 'dvw': return n * context.viewportWidth / 100;
        case 'vh': case 'dvh': return n * context.viewportHeight / 100;
        case '%': return percentOf === undefined ? `${n}%` : n * percentOf / 100;
        default: return n === 0 ? 0 : undefined; // CSS allows only zero without a unit
    }
}

/** Evaluates `min()`, `max()` or `clamp()`. With both percentages and pixels, the result keeps the
 *  percentage as the size and turns the pixels into a minimum or maximum. */
function combineLengths(fn: string, args: Length[]): Length | BoundedLength | undefined {
    const percents = args.filter(isPercent).map(arg => parseFloat(arg));
    const pixels = args.filter((arg): arg is number => typeof arg === 'number');
    const unitOf = (n: number): Length => (pixels.length ? n : `${n}%`);
    if (fn === 'clamp') {
        const [low, value, high] = args.map(arg => (typeof arg === 'number' ? arg : parseFloat(arg)));
        return args.length !== 3 ? undefined
            : percents.length && pixels.length ? { min: args[0], value: args[1], max: args[2] }
            : unitOf(Math.max(low, Math.min(value, high)));
    } else {
        const pick = fn === 'min' ? Math.min : Math.max;
        const percent: Length | undefined = percents.length ? `${pick(...percents)}%` : undefined;
        const pixel = pixels.length ? pick(...pixels) : undefined;
        return percent === undefined || pixel === undefined ? percent ?? pixel
            : fn === 'min' ? { value: percent, max: pixel } : { value: percent, min: pixel };
    }
}

function isLength(value: Length | BoundedLength | undefined): value is Length {
    return typeof value === 'number' || typeof value === 'string';
}

function isPercent(length: Length): length is `${number}%` {
    return typeof length === 'string';
}

function parseHexColor(hex: string): Rgba | undefined {
    if (/^[0-9a-f]+$/.test(hex) && [3, 4, 6, 8].includes(hex.length)) {
        const full = hex.length <= 4 ? [...hex].map(digit => digit + digit).join('') : hex;
        const channel = (i: number) => parseInt(full.slice(i * 2, i * 2 + 2), 16);
        return { r: channel(0), g: channel(1), b: channel(2), a: full.length === 8 ? channel(3) / 255 : 1 };
    }
    return undefined;
}

/** Parses the arguments of `color-mix(in srgb, A [p%], B [q%])`, which mixes in sRGB with
 *  premultiplied alpha, as browsers do. A missing percentage is the rest of 100%. */
function parseColorMix(body: string): Rgba | undefined {
    const [space, ...args] = splitTopLevel(body, ',').map(part => part.trim());
    const mixed = args.map(arg => {
        const withPercent = /^(.*\S)\s+(\S+)%$/.exec(arg);
        const color = parseColor(withPercent ? withPercent[1] : arg);
        const percent = withPercent ? parseNumber(withPercent[2]) : undefined;
        return {
            color: color === 'currentcolor' || (withPercent && percent === undefined) ? undefined : color, percent,
        };
    });
    if (space === 'in srgb' && mixed.length === 2 && mixed.every(m => m.color
        && (m.percent === undefined || m.percent >= 0 && m.percent <= 100))) {
        const [first, second] = mixed;
        const firstPercent = first.percent ?? (second.percent === undefined ? 50 : 100 - second.percent);
        const secondPercent = second.percent ?? 100 - firstPercent;
        const total = firstPercent + secondPercent;
        if (!total)
            return undefined;
        const firstShare = firstPercent / total;
        const weights = [first.color!.a * firstShare, second.color!.a * (1 - firstShare)];
        const a = weights[0] + weights[1];
        const mix = (channel: 'r' | 'g' | 'b') =>
            a && Math.round((first.color![channel] * weights[0] + second.color![channel] * weights[1]) / a);
        return { r: mix('r'), g: mix('g'), b: mix('b'), a: a * Math.min(1, total / 100) };
    }
    return undefined;
}

function parseColorFunction(name: string, body: string): Rgba | undefined {
    const [channelTexts, alphaText] = splitColorArguments(body);
    const alpha = alphaText === undefined ? 1 : parseAlpha(alphaText);
    const rgb = channelTexts?.length !== 3 ? undefined
        : name.startsWith('rgb') ? parseRgbChannels(channelTexts) : parseHslChannels(channelTexts);
    return rgb && alpha !== undefined ? { r: rgb[0], g: rgb[1], b: rgb[2], a: alpha } : undefined;
}

/** Splits the arguments of a color function into its three channels and its optional alpha. */
function splitColorArguments(body: string): [string[] | undefined, string | undefined] {
    if (body.includes(',')) {
        const parts = body.split(',').map(part => part.trim());
        return parts.length === 4 ? [parts.slice(0, 3), parts[3]] : [parts, undefined];
    } else {
        const [channels, alpha, ...extra] = body.split('/');
        return [extra.length ? undefined : channels.trim().split(/\s+/), alpha?.trim()];
    }
}

/** Parses an alpha value from 0 to 1, or from 0% to 100%. */
export function parseAlpha(text: string): number | undefined {
    const percent = text.trim().endsWith('%');
    const n = parseNumber(percent ? text.trim().slice(0, -1) : text);
    return n === undefined ? undefined : clamp(percent ? n / 100 : n, 0, 1);
}

function parseRgbChannels(texts: string[]): number[] | undefined {
    const channels = texts.map(text => {
        const n = parseNumber(text.endsWith('%') ? text.slice(0, -1) : text);
        return n === undefined ? undefined : Math.round(clamp(text.endsWith('%') ? n * 2.55 : n, 0, 255));
    });
    return channels.every((n): n is number => n !== undefined) ? channels : undefined;
}

function parseHslChannels([hueText, saturationText, lightnessText]: string[]): number[] | undefined {
    const hue = parseNumber(hueText.replace(/deg$/, ''));
    const saturation = parseNumber(saturationText.replace(/%$/, ''));
    const lightness = parseNumber(lightnessText.replace(/%$/, ''));
    return hue === undefined || saturation === undefined || lightness === undefined ? undefined
        : hslToRgb(((hue % 360) + 360) % 360, clamp(saturation / 100, 0, 1), clamp(lightness / 100, 0, 1));
}

/** Converts a hue in degrees, and a saturation and lightness from 0 to 1, to red, green and blue. */
function hslToRgb(hue: number, saturation: number, lightness: number): number[] {
    const chroma = saturation * Math.min(lightness, 1 - lightness);
    const channel = (n: number) => {
        const k = (n + hue / 30) % 12;
        return lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [channel(0), channel(8), channel(4)].map(value => Math.round(value * 255));
}

function clamp(n: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, n));
}

let namedColors: Map<string, string> | undefined;

/** Gets the hex digits of each CSS named color. */
function getNamedColors(): Map<string, string> {
    if (!namedColors) {
        const words = ('aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc '
            + 'bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a '
            + 'burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 '
            + 'cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b '
            + 'darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b '
            + 'darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 '
            + 'darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f '
            + 'darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff '
            + 'dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 '
            + 'forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 '
            + 'goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 '
            + 'hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa '
            + 'lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 '
            + 'lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 '
            + 'lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa '
            + 'lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 '
            + 'lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 '
            + 'mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db '
            + 'mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc '
            + 'mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 '
            + 'navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 '
            + 'orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee '
            + 'palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd '
            + 'powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f '
            + 'royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 '
            + 'seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 '
            + 'slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 '
            + 'thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff '
            + 'whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32').split(' ');
        namedColors = new Map(words.filter((_, i) => i % 2 === 0).map((name, i) => [name, words[i * 2 + 1]]));
    }
    return namedColors;
}
