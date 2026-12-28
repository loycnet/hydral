import type { ComputedValue, Length } from './types.js';
import {
    parseAlpha, parseColor, parseLength, parseNumber, splitTopLevel, type BoundedLength, type LengthContext,
} from './values.js';

/** How a property's value is parsed and computed. An array lists the allowed keywords. */
type ValueKind = 'length' | 'size' | 'length|auto' | 'length|none' | 'borderWidth' | 'number' | 'alpha'
    | 'integer|auto' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'normal|length' | 'ratio' | 'color' | 'raw'
    | readonly string[];

interface PropertyInfo {
    readonly kind: ValueKind;
    /** The initial value, as CSS text. */
    readonly initial: string;
    readonly inherited?: true;
    /** Whether CSS rejects negative literals and clamps negative math results to zero. */
    readonly nonNegative?: true;
}

export const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
const corners = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'] as const;
/** Border and outline styles. `tight`, which is not CSS, is a line that hugs what it surrounds:
 *  the terminal head draws it in eighth blocks (`▁▕▏▔`), and CSS gets `solid` instead. */
const borderStyles = ['none', 'hidden', 'solid', 'dashed', 'dotted', 'double', 'tight'] as const;
const outlineStyles = ['none', 'auto', 'solid', 'dashed', 'dotted', 'double', 'tight'] as const;
const decorationLines = ['none', 'underline', 'overline', 'line-through'];
const borderWidthKeywords = new Map([['thin', 1], ['medium', 3], ['thick', 5]]);
const inherited = true;

/** Longhand properties that the engine computes. Where CSS's initial values make layout fragile,
 *  they follow Yoga (the flexbox engine of React Native) instead: every node is a column flexbox
 *  that is positioned relative to its normal place, does not shrink, and has no minimum size. */
export const longhands = {
    display: { kind: ['flex', 'block', 'grid', 'none'], initial: 'flex' },
    flexDirection: { kind: ['column', 'row', 'column-reverse', 'row-reverse'], initial: 'column' },
    flexWrap: { kind: ['nowrap', 'wrap', 'wrap-reverse'], initial: 'nowrap' },
    flexGrow: { kind: 'number', initial: '0' },
    flexShrink: { kind: 'number', initial: '0' },
    flexBasis: { kind: 'length|auto', initial: 'auto', nonNegative: true },
    alignItems: { kind: ['stretch', 'flex-start', 'flex-end', 'center', 'baseline'], initial: 'stretch' },
    alignSelf: { kind: ['auto', 'stretch', 'flex-start', 'flex-end', 'center', 'baseline'], initial: 'auto' },
    alignContent: { kind: ['stretch', 'flex-start', 'flex-end', 'center', 'space-between', 'space-around',
                           'space-evenly'], initial: 'stretch' },
    justifyContent: { kind: ['flex-start', 'flex-end', 'center', 'space-between', 'space-around',
                             'space-evenly'], initial: 'flex-start' },
    /** A grid's columns, in a subset of CSS's syntax (see `parseGridColumns` in grid.ts). */
    gridTemplateColumns: { kind: 'raw', initial: 'none' },
    /** The columns that a grid's cell spans: `'span 2'` (see `getGridSpan`). */
    gridColumn: { kind: 'raw', initial: 'auto' },
    rowGap: { kind: 'length', initial: '0', nonNegative: true },
    columnGap: { kind: 'length', initial: '0', nonNegative: true },
    position: { kind: ['relative', 'absolute'], initial: 'relative' },
    ...makePropertyEntries('', ['top', 'right', 'bottom', 'left'], '', { kind: 'length|auto', initial: 'auto' }),
    width: { kind: 'size', initial: 'auto', nonNegative: true },
    height: { kind: 'size', initial: 'auto', nonNegative: true },
    minWidth: { kind: 'length', initial: '0', nonNegative: true },
    minHeight: { kind: 'length', initial: '0', nonNegative: true },
    maxWidth: { kind: 'length|none', initial: 'none', nonNegative: true },
    maxHeight: { kind: 'length|none', initial: 'none', nonNegative: true },
    aspectRatio: { kind: 'ratio', initial: 'auto' },
    ...makePropertyEntries('margin', sides, '', { kind: 'length|auto', initial: '0' }),
    ...makePropertyEntries('padding', sides, '', { kind: 'length', initial: '0', nonNegative: true }),
    /** The room that scrolling something into view keeps between it and the scroll container's edges.
     *  A Scroller takes it from its own style (the root's), and `auto` means 0. */
    ...makePropertyEntries('scrollPadding', sides, '', { kind: 'length|auto', initial: 'auto', nonNegative: true }),
    ...makePropertyEntries('border', sides, 'Width', { kind: 'borderWidth', initial: 'medium', nonNegative: true }),
    ...makePropertyEntries('border', sides, 'Style', { kind: borderStyles, initial: 'none' }),
    ...makePropertyEntries('border', sides, 'Color', { kind: 'color', initial: 'currentcolor' }),
    ...makePropertyEntries('border', corners, 'Radius', { kind: 'length', initial: '0', nonNegative: true }),
    /** An outline takes no room in layout; it is drawn `outlineOffset` beyond the border box
     *  (the terminal head draws it on the box's edge cells instead). */
    outlineWidth: { kind: 'borderWidth', initial: 'medium', nonNegative: true },
    outlineStyle: { kind: outlineStyles, initial: 'none' },
    outlineColor: { kind: 'color', initial: 'currentcolor' },
    outlineOffset: { kind: 'length', initial: '0' },
    overflow: { kind: ['visible', 'hidden', 'clip'], initial: 'visible' },
    zIndex: { kind: 'integer|auto', initial: 'auto' },
    opacity: { kind: 'alpha', initial: '1' },
    backgroundColor: { kind: 'color', initial: 'transparent' },
    boxShadow: { kind: 'raw', initial: 'none' },
    filter: { kind: 'raw', initial: 'none' },
    transform: { kind: 'raw', initial: 'none' },
    transformOrigin: { kind: 'raw', initial: '50% 50%' },
    /** The properties whose changes are animated, and how fast (see transitions.ts). */
    transition: { kind: 'raw', initial: 'none' },
    textOverflow: { kind: ['clip', 'ellipsis'], initial: 'clip' },
    textDecorationLine: { kind: 'raw', initial: 'none' },
    textDecorationStyle: { kind: ['solid', 'double', 'dotted', 'dashed', 'wavy'], initial: 'solid' },
    textDecorationColor: { kind: 'color', initial: 'currentcolor' },
    color: { kind: 'color', initial: 'black', inherited },
    cursor: { kind: 'raw', initial: 'auto', inherited },
    fontFamily: { kind: 'raw', initial: 'sans-serif', inherited },
    fontSize: { kind: 'fontSize', initial: '16px', inherited, nonNegative: true },
    fontStyle: { kind: ['normal', 'italic', 'oblique'], initial: 'normal', inherited },
    fontWeight: { kind: 'fontWeight', initial: '400', inherited },
    letterSpacing: { kind: 'normal|length', initial: 'normal', inherited },
    lineHeight: { kind: 'lineHeight', initial: 'normal', inherited, nonNegative: true },
    overflowWrap: { kind: ['normal', 'break-word', 'anywhere'], initial: 'normal', inherited },
    pointerEvents: { kind: ['auto', 'none'], initial: 'auto', inherited },
    textAlign: { kind: ['start', 'end', 'left', 'right', 'center', 'justify'], initial: 'start', inherited },
    textTransform: { kind: ['none', 'uppercase', 'lowercase', 'capitalize'], initial: 'none', inherited },
    visibility: { kind: ['visible', 'hidden'], initial: 'visible', inherited },
    whiteSpace: { kind: ['normal', 'nowrap', 'pre', 'pre-wrap', 'pre-line'], initial: 'normal', inherited },
} as const satisfies { readonly [name: string]: PropertyInfo };

export type LonghandName = keyof typeof longhands;
export const longhandNames = Object.keys(longhands) as LonghandName[];

/** A shorthand property, which sets several longhands at once. */
interface ShorthandInfo {
    readonly longhands: readonly LonghandName[];
    /** Whether a number in a style object means pixels. */
    readonly numbersArePixels: boolean;
    /** Splits the shorthand's value, already split at whitespace, into values for its longhands
     *  (undefined means the initial value). Returns undefined if the value is invalid. */
    readonly expand: (tokens: readonly string[]) => ReadonlyArray<string | undefined> | undefined;
}

const makeSideShorthand = (prefix: string, suffix: string) => makeBoxShorthand(getLonghandNames(prefix, sides, suffix));

export const shorthands = {
    margin: makeSideShorthand('margin', ''),
    padding: makeSideShorthand('padding', ''),
    scrollPadding: makeSideShorthand('scrollPadding', ''),
    inset: makeBoxShorthand(['top', 'right', 'bottom', 'left']),
    borderWidth: makeSideShorthand('border', 'Width'),
    borderStyle: makeSideShorthand('border', 'Style'),
    borderColor: makeSideShorthand('border', 'Color'),
    borderRadius: makeBoxShorthand(getLonghandNames('border', corners, 'Radius')),
    gap: {
        longhands: ['rowGap', 'columnGap'], numbersArePixels: true,
        expand: tokens => (tokens.length === 1 || tokens.length === 2
            ? [tokens[0], tokens[1] ?? tokens[0]] : undefined),
    },
    flex: { longhands: ['flexGrow', 'flexShrink', 'flexBasis'], numbersArePixels: false, expand: expandFlex },
    flexFlow: {
        longhands: ['flexDirection', 'flexWrap'], numbersArePixels: false,
        expand: tokens => assignToGroups(tokens, [longhands.flexDirection.kind, longhands.flexWrap.kind]),
    },
    border: {
        longhands: [...getLonghandNames('border', sides, 'Width'), ...getLonghandNames('border', sides, 'Style'),
                    ...getLonghandNames('border', sides, 'Color')],
        numbersArePixels: true,
        expand: tokens => splitBorder(tokens, borderStyles)?.flatMap(value => [value, value, value, value]),
    },
    borderTop: makeBorderSideShorthand('Top'),
    borderRight: makeBorderSideShorthand('Right'),
    borderBottom: makeBorderSideShorthand('Bottom'),
    borderLeft: makeBorderSideShorthand('Left'),
    outline: {
        longhands: ['outlineWidth', 'outlineStyle', 'outlineColor'], numbersArePixels: true,
        expand: tokens => splitBorder(tokens, outlineStyles),
    },
    textDecoration: {
        longhands: ['textDecorationLine', 'textDecorationStyle', 'textDecorationColor'], numbersArePixels: false,
        expand: expandTextDecoration,
    },
} satisfies { readonly [name: string]: ShorthandInfo };

export type ShorthandName = keyof typeof shorthands;
export type PropertyName = LonghandName | ShorthandName;

/** A parsed property value. `currentcolor`, unitless line heights and sizes with bounds still
 *  need the node's color, font size or layout before they can become renderer-ready values. */
export type ParsedValue = ComputedValue | BoundedLength | { readonly factor: number } | 'currentcolor';

/** Computed types of the longhands, by kind. */
type ComputedOf<K> = K extends readonly (infer Keyword)[] ? Keyword
    : K extends 'length' ? Length : K extends 'size' | 'length|auto' ? Length | 'auto'
    : K extends 'length|none' ? Length | 'none' : K extends 'integer|auto' | 'ratio' ? number | 'auto'
    : K extends 'lineHeight' | 'normal|length' ? number | 'normal' : K extends 'raw' ? string : number;

export type ComputedLonghands = { readonly [P in LonghandName]: ComputedOf<(typeof longhands)[P]['kind']> };

export function isLonghandName(name: string): name is LonghandName {
    return Object.prototype.hasOwnProperty.call(longhands, name);
}

export function isShorthandName(name: string): name is ShorthandName {
    return Object.prototype.hasOwnProperty.call(shorthands, name);
}

/** Tells whether a number in a style object means pixels for this property (`width: 10`). */
export function areNumbersPixels(property: string): boolean {
    const pixelKinds: readonly ValueKind[] = ['length', 'size', 'length|auto', 'length|none', 'borderWidth',
                                              'fontSize', 'normal|length'];
    return isLonghandName(property) ? pixelKinds.includes(longhands[property].kind)
        : isShorthandName(property) && shorthands[property].numbersArePixels;
}

/** Tells whether a property's computed value is a color, as a number 0xTTRRGGBB. */
export function isColorProperty(property: string): boolean {
    return isLonghandName(property) && longhands[property].kind === 'color';
}

/** Tells whether CSS rejects negative values of a property. */
export function isNonNegativeProperty(property: string): boolean {
    return isLonghandName(property) && 'nonNegative' in longhands[property];
}

/** Parses a longhand's value and applies its permitted numeric range. */
export function parsePropertyValue(name: LonghandName, text: string, context: LengthContext): ParsedValue | undefined {
    const info = longhands[name];
    const value = parseValue(info.kind, text, context);
    if ('nonNegative' in info) {
        const isMath = /^(min|max|clamp)\(/i.test(text.trim());
        if (typeof value === 'number' || typeof value === 'string' && value.endsWith('%')) {
            const length = value as Length;
            const clamped = getNonNegativeLength(length);
            return isMath || length === clamped ? clamped : undefined;
        }
        if (typeof value === 'object' && 'value' in value) {
            return { value: getNonNegativeLength(value.value),
                     min: value.min === undefined ? undefined : getNonNegativeLength(value.min),
                     max: value.max === undefined ? undefined : getNonNegativeLength(value.max) };
        }
    }
    return value;
}

/** Expands and validates an entire shorthand, so an invalid component rejects all its longhands. */
export function expandShorthand(name: ShorthandName, text: string, context: LengthContext)
    : ReadonlyArray<string | undefined> | undefined {
    const shorthand = shorthands[name];
    const tokens = splitTopLevel(text, ' ');
    const values = tokens.length ? shorthand.expand(tokens) : undefined;
    return values && shorthand.longhands.every((longhand, i) => values[i] === undefined
        || parsePropertyValue(longhand, values[i]!, context) !== undefined) ? values : undefined;
}

/** Parses a value of the given kind, or returns undefined if it is invalid. `context.fontSize` must
 *  be the parent's font size when parsing a font size. */
export function parseValue(kind: ValueKind, text: string, context: LengthContext): ParsedValue | undefined {
    const trimmed = text.trim(), keyword = trimmed.toLowerCase();
    if (typeof kind !== 'string')
        return kind.includes(keyword) ? keyword : undefined;
    switch (kind) {
        case 'raw': return trimmed || undefined;
        case 'color': return parseColor(trimmed);
        case 'number': return getNonNegativeNumber(parseNumber(trimmed));
        case 'alpha': return parseAlpha(trimmed);
        case 'integer|auto': return keyword === 'auto' ? 'auto' : getIntegerIfValid(parseNumber(trimmed));
        case 'ratio': return keyword === 'auto' ? 'auto' : parseRatio(trimmed);
        case 'fontWeight': return keyword === 'normal' ? 400 : keyword === 'bold' ? 700
            : getFontWeightIfValid(parseNumber(trimmed));
        case 'fontSize': return getPixelsIfAbsolute(parseLength(trimmed, context, context.fontSize));
        case 'lineHeight': return keyword === 'normal' ? 'normal' : parseLineHeight(trimmed, context);
        case 'normal|length': return keyword === 'normal' ? 'normal'
            : getPixelsIfAbsolute(parseLength(trimmed, context));
        case 'borderWidth': return borderWidthKeywords.get(keyword)
            ?? getPixelsIfAbsolute(parseLength(trimmed, context));
        case 'length': return getLengthIfUnbounded(parseLength(trimmed, context));
        case 'length|auto': return keyword === 'auto' ? 'auto' : getLengthIfUnbounded(parseLength(trimmed, context));
        case 'length|none': return keyword === 'none' ? 'none' : getLengthIfUnbounded(parseLength(trimmed, context));
        case 'size': return keyword === 'auto' ? 'auto' : parseLength(trimmed, context);
    }
}

function parseLineHeight(text: string, context: LengthContext): ParsedValue | undefined {
    const factor = getNonNegativeNumber(parseNumber(text));
    return factor !== undefined ? { factor } : getPixelsIfAbsolute(parseLength(text, context, context.fontSize));
}

function parseRatio(text: string): number | undefined {
    const [width, height = 1, ...extra] = text.split('/').map(part => parseNumber(part) ?? NaN);
    const ratio = width / height;
    return extra.length === 0 && ratio > 0 && isFinite(ratio) ? ratio : undefined;
}

function getLengthIfUnbounded(length: Length | BoundedLength | undefined): Length | undefined {
    return typeof length === 'object' ? undefined : length;
}

function getPixelsIfAbsolute(length: Length | BoundedLength | undefined): number | undefined {
    return typeof length === 'number' ? length : undefined;
}

function getNonNegativeNumber(n: number | undefined): number | undefined {
    return n !== undefined && n >= 0 ? n : undefined;
}

function getIntegerIfValid(n: number | undefined): number | undefined {
    return n !== undefined && Number.isInteger(n) ? n : undefined;
}

function getFontWeightIfValid(n: number | undefined): number | undefined {
    return n !== undefined && n >= 1 && n <= 1000 ? n : undefined;
}

function getNonNegativeLength(length: Length): Length {
    return typeof length === 'number' ? Math.max(0, length) : `${Math.max(0, parseFloat(length))}%`;
}

/** Makes one property name per middle part, e.g. `marginTop` ... `marginLeft`, all with the same
 *  info. */
function makePropertyEntries<const Prefix extends string, const Middle extends string, const Suffix extends string,
                            const Info extends PropertyInfo>(prefix: Prefix, middles: readonly Middle[],
                                                             suffix: Suffix, info: Info) {
    return Object.fromEntries(middles.map(middle => [prefix + middle + suffix, info])) as
        Record<`${Prefix}${Middle}${Suffix}`, Info>;
}

/** Lists longhand names made of a prefix, a middle part and a suffix, e.g. `borderTopWidth`. */
function getLonghandNames(prefix: string, middles: readonly string[], suffixes: string | readonly string[])
    : LonghandName[] {
    const suffixList = typeof suffixes === 'string' ? [suffixes] : suffixes;
    return middles.flatMap(middle => suffixList.map(suffix => prefix + middle + suffix)).filter(isLonghandName);
}

/** Makes a shorthand that takes 1 to 4 values for top, right, bottom and left, as `margin` does. */
function makeBoxShorthand(longhandNames: readonly LonghandName[]): ShorthandInfo {
    return {
        longhands: longhandNames, numbersArePixels: true,
        expand: ([top, right = top, bottom = top, left = right, ...extra]) =>
            (top !== undefined && extra.length === 0 ? [top, right, bottom, left] : undefined),
    };
}

/** Makes a shorthand such as `borderTop`, which sets the width, style and color of one side. */
function makeBorderSideShorthand(side: typeof sides[number]): ShorthandInfo {
    return { longhands: getLonghandNames('border', [side], ['Width', 'Style', 'Color']),
             numbersArePixels: true, expand: tokens => splitBorder(tokens, borderStyles) };
}

/** Splits `flex`: `none`, `auto`, or up to two numbers (grow and shrink) and one basis. */
function expandFlex(tokens: readonly string[]): ReadonlyArray<string | undefined> | undefined {
    const keyword = tokens.length === 1 ? tokens[0].toLowerCase() : '';
    const numbers = [...tokens];
    let basis: string | undefined;
    if (numbers.length && parseNumber(numbers[0]) === undefined)
        basis = numbers.shift();
    else if (numbers.length && (parseNumber(numbers[numbers.length - 1]) === undefined
        || numbers.length === 3 && parseNumber(numbers[2]) === 0))
        basis = numbers.pop();
    return keyword === 'none' ? ['0', '0', 'auto'] : keyword === 'auto' ? ['1', '1', 'auto']
        : tokens.length === 0 || numbers.length > 2 || numbers.some(token => parseNumber(token) === undefined)
            ? undefined
        : [numbers[0] ?? '1', numbers[1] ?? '1', basis ?? '0%'];
}

/** Splits `border`, `borderTop` or `outline` into a width, one of `styles` and a color, which may
 *  come in any order. */
function splitBorder(tokens: readonly string[], styles: readonly string[]): Array<string | undefined> | undefined {
    const isWidth = (token: string) => /^([\d.+-]|(min|max|clamp)\()/i.test(token)
        || borderWidthKeywords.has(token.toLowerCase());
    return assignToGroups(tokens, [isWidth, styles, () => true]);
}

/** Splits `textDecoration` into lines (several are allowed), a style and a color. */
function expandTextDecoration(tokens: readonly string[]): ReadonlyArray<string | undefined> | undefined {
    const lines = tokens.filter(token => decorationLines.includes(token.toLowerCase()));
    const others = assignToGroups(tokens.filter(token => !lines.includes(token)),
                                  [longhands.textDecorationStyle.kind, () => true]);
    return others && [lines.length ? lines.join(' ') : undefined, ...others];
}

/** Gives each token to the first group that accepts it and has no token yet. A group is a list of
 *  keywords or a test. Returns undefined if a token fits no group. */
function assignToGroups(tokens: readonly string[],
                        groups: ReadonlyArray<readonly string[] | ((token: string) => boolean)>)
    : Array<string | undefined> | undefined {
    const assigned: Array<string | undefined> = groups.map(() => undefined);
    for (const token of tokens) {
        const accepts = (group: (typeof groups)[number]) =>
            (typeof group === 'function' ? group(token) : group.includes(token.toLowerCase()));
        const index = groups.findIndex((group, i) => assigned[i] === undefined && accepts(group));
        if (index < 0)
            return undefined;
        assigned[index] = token;
    }
    return assigned;
}
