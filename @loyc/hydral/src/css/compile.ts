import { formatIfColor } from '../all-purpose/colors.js';
import { toCssGridColumns } from './grid.js';
import { parseSelector, type CompoundSelector, type Selector } from './selectors.js';
import { flattenNodeStyle, flattenStyleSheet, type FlatRule } from './sheet.js';
import type { StyleProperties, StyleSheet, StyleValue } from './types.js';

// Compiles style sheets and node styles into CSS text, for heads that render with a browser.
// The CSS matches what `StyleEngine` computes:
// - A type such as `TextBox` becomes the class `h-TextBox`, and a part such as `label` becomes
//   `h-label`; user classes stay as they are. Heads put these classes on their elements.
// - States that the browser tracks become pseudo-classes: `:hover`, `:active`, `:focus-visible`,
//   `:focus-within`, `:first-child`, `:last-child`, `:only-child` and `:placeholder-shown`.
//   `:focus` becomes `:focus-within`, so a widget counts as focused while any part of it has
//   focus. Other states, such as `disabled` or `invalid`, become `[data-state~="disabled"]`,
//   and heads list a node's states in its `data-state` attribute.
// - Each style sheet goes in its own `@layer`, so later sheets win regardless of specificity.
//   Node styles are not in a layer, so they beat every sheet.
// - `extends` becomes `:is()`: if `.primary` extends `.button`, `.button` in any selector becomes
//   `:is(.button, .primary)`, which has the same specificity. In a node's own style, the names
//   it extends are returned as classes for the head to add to the node.
// - A rule with a `transition` is followed by one that turns it off for users who prefer reduced
//   motion.

export interface CssCompileOptions {
    /** Prefix of the classes that types and parts become; `'h-'` by default. */
    classPrefix?: string;
    onWarning?(message: string): void;
}

/** A style sheet and the name of the `@layer` it goes in. */
export interface LayeredStyleSheet {
    readonly layer: string;
    readonly sheet: StyleSheet;
}

/** What `compileNodeStyle` produces for one node. */
export interface CompiledNodeStyle {
    /** CSS rules in which `&` became `.${className}`. */
    readonly css: string;
    /** Classes to add to the node, for the types and classes its style `extends`. */
    readonly classNames: readonly string[];
}

const pseudoClassStates = new Set(['hover', 'active', 'focus-visible', 'focus-within', 'first-child',
                                   'last-child', 'only-child', 'placeholder-shown']);
const simpleNamePattern = /^(\.[\w-]+|[A-Z][\w-]*)$/;

/** Compiles style sheets, in increasing order of priority, into CSS text with one `@layer` each.
 *  Names that rules extend (`'.primary': { extends: ['.button'] }`) apply across all sheets. */
export function compileStyleSheets(sheets: readonly LayeredStyleSheet[], options: CssCompileOptions = {}): string {
    const warn = options.onWarning ?? (() => {});
    const flatSheets = sheets.map(({ layer, sheet }) => ({ layer, rules: flattenStyleSheet(sheet, warn) }));
    const extend = makeSelectorExtender(flatSheets.flatMap(sheet => sheet.rules), options.classPrefix ?? 'h-', warn);
    const compiler = new SelectorCompiler(options.classPrefix ?? 'h-', undefined, warn);
    const layerOrder = sheets.length ? `@layer ${sheets.map(sheet => sheet.layer).join(', ')};\n` : '';
    return layerOrder + flatSheets.map(({ layer, rules }) =>
        `@layer ${layer} {\n${rules.map(rule => compileRule(rule, compiler, extend)).join('')}}\n`).join('');
}

/** Makes CSS that `compileStyleSheets` made earlier, such as a head's, apply to the names that
 *  extend its names in `sheets`: if `.big` extends `Button` there, `.h-Button` becomes
 *  `:is(.h-Button, .big)`. */
export function extendCss(css: string, sheets: readonly StyleSheet[], options: CssCompileOptions = {}): string {
    const warn = options.onWarning ?? (() => {});
    const rules = sheets.flatMap(sheet => flattenStyleSheet(sheet, () => {}));
    const extend = makeSelectorExtender(rules, options.classPrefix ?? 'h-', warn);
    return css.replace(/[^{}]+(?=\{)/g, extend);
}

/** Compiles a node's own style into rules for the class `className`, which the head gives the
 *  node, together with the returned `classNames`. (Classes in nested selectors, such as
 *  `'& .button'`, do not match the names that extend them, unlike in style sheets.) */
export function compileNodeStyle(style: StyleProperties, className: string, options: CssCompileOptions = {})
    : CompiledNodeStyle {
    const warn = options.onWarning ?? (() => {});
    const prefix = options.classPrefix ?? 'h-';
    const rules = flattenNodeStyle(style, warn);
    const compiler = new SelectorCompiler(prefix, className, warn);
    const extended = rules.filter(rule => rule.selectors.length === 1 && rule.selectors[0] === '&')
                          .flatMap(rule => rule.extendsNames);
    return {
        css: rules.map(rule => compileRule(rule, compiler)).join(''),
        classNames: extended.filter(name => simpleNamePattern.test(name))
                            .map(name => name.startsWith('.') ? name.slice(1) : prefix + name),
    };
}

/** Converts a property and its value to a CSS declaration, e.g. `backgroundColor: 'red'` to
 *  `background-color: red`. A number means pixels in properties that take lengths, and a color
 *  (0xTTRRGGBB) in those that take colors. */
export function toCssDeclaration(property: string, value: StyleValue): string {
    value = formatIfColor(property, value);
    const isCustom = property.startsWith('--');
    const name = isCustom ? property
        : property.replace(/^(Webkit|Moz|ms)(?=[A-Z])/, prefix => '-' + prefix.toLowerCase())
                  .replace(/[A-Z]/g, ch => '-' + ch.toLowerCase()).toLowerCase();
    const isPixels = typeof value === 'number' && value !== 0 && !isCustom && !unitlessProperties.has(property);
    // In the style language, `1fr` is CSS's `minmax(0, 1fr)` (see grid.ts), and the `tight` line
    // style (see properties.ts) is CSS's `solid`
    const css = typeof value !== 'string' ? value
        : property === 'gridTemplateColumns' ? toCssGridColumns(value)
        : /^(border(Top|Right|Bottom|Left)?|outline)(Style)?$/.test(property)
            ? value.replace(/(^|[\s,(])tight(?=[\s,)]|$)/g, '$1solid') : value;
    return `${name}: ${isPixels ? `${value}px` : css}`;
}

function compileRule(rule: FlatRule, compiler: SelectorCompiler, extend = (selector: string) => selector): string {
    const declarations = rule.declarations.map(([property, value]) => `  ${toCssDeclaration(property, value)};\n`);
    const selectors = declarations.length ? rule.selectors.map(text => compiler.compile(text)) : [];
    if (!selectors.length || !selectors.every(s => s !== undefined))
        return '';
    const css = extend(selectors.join(',\n')) + ' {\n';
    // Users who ask their system for less motion get no transitions, as in the other heads
    const reduced = rule.declarations.some(([property, value]) => property === 'transition' && value !== 'none')
        ? `@media (prefers-reduced-motion: reduce) {\n${css}  transition: none;\n}\n}\n` : '';
    return `${css}${declarations.join('')}}\n${reduced}`;
}

/** Translates selectors of the style language into CSS selectors. */
class SelectorCompiler {
    constructor(private readonly prefix: string, private readonly scopeClass: string | undefined,
                private readonly warn: (message: string) => void) {}

    /** Returns undefined, after a warning, if the selector is invalid. */
    compile(text: string): string | undefined {
        let selector: Selector;
        try {
            selector = parseSelector(text);
        } catch (e) {
            this.warn(e instanceof Error ? e.message : String(e));
            return undefined;
        }
        return selector.compounds.map((compound, i) => (i === 0 ? ''
            : selector.combinators[i - 1] === 'child' ? ' > ' : ' ') + this.compileCompound(compound)).join('');
    }

    private compileCompound(c: CompoundSelector): string {
        const parts = [
            c.isScope ? (this.scopeClass ? '.' + this.scopeClass : ':scope') : '',
            c.type ? `.${this.prefix}${c.type}` : '',
            c.part ? `.${this.prefix}${c.part}` : '',
            ...c.classNames,
            ...c.states.map(compileState),
            ...c.absentStates.map(state => `:not(${compileState(state)})`),
        ];
        return parts.join('') || '*';
    }
}

/** Makes a function that turns each class in a CSS selector into `:is()` of it and the classes of the
 *  names that extend it in `rules`. */
function makeSelectorExtender(rules: readonly FlatRule[], prefix: string, warn: (message: string) => void)
    : (selector: string) => string {
    const toClass = (name: string) => name.startsWith('.') ? name : `.${prefix}${name}`;
    const extenders = new Map([...findExtenders(rules, warn)].map(([name, names]) =>
        [toClass(name), `:is(${[name, ...names].map(toClass).join(', ')})`]));
    return selector => selector.replace(/\.[\w-]+/g, name => extenders.get(name) ?? name);
}

function compileState(state: string): string {
    return state === 'focus' ? ':focus-within'
        : pseudoClassStates.has(state) ? `:${state}` : `[data-state~="${state}"]`;
}

/** Maps each class or type to the classes and types that extend it, directly or indirectly. */
function findExtenders(rules: readonly FlatRule[], warn: (message: string) => void)
    : Map<string, string[]> {
    const bases = new Map<string, string[]>();
    for (const rule of rules) {
        if (rule.extendsNames.length) {
            const [selector] = rule.selectors;
            if (rule.selectors.length === 1 && simpleNamePattern.test(selector))
                bases.set(selector, [...bases.get(selector) ?? [], ...rule.extendsNames]);
            else
                warn(`extends can name classes and types only in a rule for a single class or type, not in ${
                    rule.selectors.join(', ')}`);
        }
    }
    const extenders = new Map<string, string[]>();
    for (const derived of bases.keys()) {
        for (const base of getAllBases(derived, new Set()))
            extenders.set(base, [...extenders.get(base) ?? [], derived]);
    }
    return extenders;

    function getAllBases(name: string, visited: Set<string>): string[] {
        return (bases.get(name) ?? []).flatMap(base => visited.has(base) ? []
            : (visited.add(base), [base, ...getAllBases(base, visited)]));
    }
}

// Properties in which a number is not a length, as in React. The engine's tables (properties.ts) know
// this too, but are much bigger, and browsers' apps need nothing else of them.
const unitlessProperties = new Set([
    'animationIterationCount', 'aspectRatio', 'borderImageOutset', 'borderImageSlice', 'borderImageWidth',
    'columnCount', 'columns', 'fillOpacity', 'flex', 'flexGrow', 'flexShrink', 'fontWeight', 'gridArea',
    'gridColumn', 'gridColumnEnd', 'gridColumnStart', 'gridRow', 'gridRowEnd', 'gridRowStart', 'lineClamp',
    'lineHeight', 'opacity', 'order', 'orphans', 'scale', 'stopOpacity', 'strokeDasharray', 'strokeDashoffset',
    'strokeMiterlimit', 'strokeOpacity', 'strokeWidth', 'tabSize', 'widows', 'zIndex', 'zoom', 'WebkitLineClamp',
]);
