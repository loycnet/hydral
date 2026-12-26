import { convertHslaToColor, mixColors, packColor, parseColorCode } from '../all-purpose/colors.js';
import type { Length } from './types.js';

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

const invisible = 0xff000000;
/** The colors that `parseColor` knows by name. `@loyc/hydral/css/namedColors` adds the rest of CSS's. */
export const namedColors = new Map([['transparent', invisible], ['black', 0], ['white', 0xffffff]]);

/** Parses a CSS color into a number 0xTTRRGGBB (see colors.ts): a # code, `rgb()`, `rgba()`,
 *  `hsl()`, `hsla()`, `color-mix(in srgb, ...)`, `transparent`, `black`, `white`, another named
 *  color if the app imports `@loyc/hydral/css/namedColors`, or `currentColor`, which is returned as
 *  `'currentcolor'` because its value depends on the node. */
export function parseColor(text: string): number | 'currentcolor' | undefined {
    const lower = text.trim().toLowerCase();
    const [, name, body] = /^(rgba?|hsla?|color-mix)\(([^]*)\)$/.exec(lower) ?? [];
    return lower === 'currentcolor' ? lower
        : name === 'color-mix' ? parseColorMix(body)
        : name ? parseColorFunction(name, body)
        : namedColors.get(lower) ?? parseColorCode(lower);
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

/** Parses the arguments of `color-mix(in srgb, A [p%], B [q%])`, which mixes in sRGB with
 *  premultiplied alpha, as browsers do. A missing percentage is the rest of 100%. */
function parseColorMix(body: string): number | undefined {
    const [space, ...args] = splitTopLevel(body, ',').map(part => part.trim());
    const mixed = args.map(arg => {
        const withPercent = /^(.*\S)\s+(\S+)%$/.exec(arg);
        const color = parseColor(withPercent ? withPercent[1] : arg);
        const percent = withPercent ? parseNumber(withPercent[2]) : undefined;
        return {
            color: color === 'currentcolor' || (withPercent && percent === undefined) ? undefined : color, percent,
        };
    });
    if (space === 'in srgb' && mixed.length === 2 && mixed.every(m => m.color !== undefined
        && (m.percent === undefined || m.percent >= 0 && m.percent <= 100))) {
        const [first, second] = mixed;
        const firstPercent = first.percent ?? (second.percent === undefined ? 50 : 100 - second.percent);
        const secondPercent = second.percent ?? 100 - firstPercent;
        const total = firstPercent + secondPercent;
        if (!total)
            return undefined;
        const color = mixColors(first.color!, second.color!, secondPercent / total);
        return total < 100 ? mixColors(invisible, color, total / 100) : color;
    }
    return undefined;
}

function parseColorFunction(name: string, body: string): number | undefined {
    const [channelTexts, alphaText] = splitColorArguments(body);
    const alpha = alphaText === undefined ? 1 : parseAlpha(alphaText);
    return channelTexts?.length !== 3 || alpha === undefined ? undefined
        : name.startsWith('rgb') ? parseRgb(channelTexts, alpha) : parseHsl(channelTexts, alpha);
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

function parseRgb(texts: string[], alpha: number): number | undefined {
    const [r, g, b] = texts.map(text => {
        const n = parseNumber(text.replace(/%$/, ''));
        return n === undefined ? NaN : clamp(text.endsWith('%') ? n * 2.55 : n, 0, 255);
    });
    return isNaN(r + g + b) ? undefined : packColor(r, g, b, alpha);
}

function parseHsl(texts: string[], a: number): number | undefined {
    const [h, s, l] = texts.map((text, i) => parseNumber(text.replace(i ? /%$/ : /deg$/, '')) ?? NaN);
    return isNaN(h + s + l) ? undefined
        : convertHslaToColor({ h, s: clamp(s / 100, 0, 1), l: clamp(l / 100, 0, 1), a });
}

function clamp(n: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, n));
}
