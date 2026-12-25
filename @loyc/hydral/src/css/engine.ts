import { formatIfColor } from '../colors.js';
import {
    areNumbersPixels, expandShorthand, isLonghandName, isShorthandName, longhandNames, longhands,
    parsePropertyValue, shorthands, sides,
    type LonghandName, type ParsedValue, type ShorthandName,
} from './properties.js';
import { rewriteDeclaration } from './rewrites.js';
import { matchesSelector, parseSelector, type Selector } from './selectors.js';
import { flattenNodeStyle, flattenStyleSheet, type FlatRule } from './sheet.js';
import type {
    ComputedStyle, ComputedValue, StyledNode, StyleEngineOptions, StyleProperties, StyleSheet, StyleValue,
} from './types.js';
import { getVarReferences, substituteVars, type BoundedLength, type LengthContext } from './values.js';

/** One property set by a rule, after shorthands have been split into their longhands. */
interface Declaration {
    /** A longhand, custom, extra or unknown property. */
    readonly property: string;
    /** The value as written. If `shorthand` is set, this is the shorthand's whole value. */
    readonly text: string;
    readonly shorthand?: ShorthandName;
    /** Position in source order, counted across all style sheets and node styles. */
    readonly order: number;
}

interface IndexedRule {
    readonly selector: Selector;
    /** Index of the style sheet, or the number of style sheets for rules from a node's own style. */
    readonly layer: number;
    readonly declarations: readonly Declaration[];
}

/** The rules of a node's own style, and the classes and types its `extends` gives the node. */
interface NodeStyleRules {
    readonly rules: readonly IndexedRule[];
    readonly names: readonly string[];
}

/** The declaration that sets a property of a node, and the rule it belongs to. */
interface Winner {
    readonly rule: IndexedRule;
    readonly declaration: Declaration;
    /** Distance to the owner of a node-style rule. Ancestor styles precede descendant styles. */
    readonly ownerDistance: number;
}

/** Facts about a computed style that its children need but which are not part of it. */
interface Internals {
    readonly rootFontSize: number;
    /** Set if lineHeight was a unitless number, which children inherit instead of the pixels. */
    readonly lineHeightFactor?: number;
    readonly vars: ReadonlyMap<string, string>;
}

/** What computing a node's longhands needs. */
interface NodeEnvironment {
    readonly winners: ReadonlyMap<string, Winner>;
    readonly vars: ReadonlyMap<string, string>;
    readonly parentStyle?: ComputedStyle;
    readonly parentInternals?: Internals;
    context: LengthContext;
}

const strokePrefixes = [...sides.map(side => 'border' + side), 'outline'];
const cssWideKeywords = new Set(['inherit', 'initial', 'unset']);
const simpleNamePattern = /^(\.[\w-]+|[A-Z][\w-]*)$/;
const defaultFontSize = 16;
const sizeBounds = { width: ['minWidth', 'maxWidth'], height: ['minHeight', 'maxHeight'] } as const;
const internalsOf = new WeakMap<ComputedStyle, Internals>();

/** Computes the styles of nodes from CSS-like style sheets, for heads that do not render with a
 *  browser's CSS. It supports a subset of CSS selectors, the cascade, inheritance, custom
 *  properties with `var()`, and Sass-like nesting and `extends`; see docs/design/css-engine.md. */
export class StyleEngine {
    /** Size of the viewport in pixels, for `vw`, `vh`, `dvw` and `dvh`. Set it when the viewport
     *  changes size. */
    viewport: { width: number; height: number };
    private readonly ruleIndex = new Map<string, IndexedRule[]>();
    /** Maps each class (`'.primary'`) or type to the classes and types it extends. */
    private readonly baseNames = new Map<string, string[]>();
    private readonly nodeStyles = new WeakMap<StyleProperties, NodeStyleRules>();
    private readonly reported = new Set<string>();
    private readonly nodeStyleLayer: number;
    private nextOrder = 0;

    /** Creates an engine for style sheets in increasing order of priority, like CSS layers. */
    constructor(styleSheets: readonly StyleSheet[], private readonly options: StyleEngineOptions = {}) {
        this.viewport = options.viewport ?? { width: 0, height: 0 };
        this.nodeStyleLayer = styleSheets.length;
        styleSheets.forEach((sheet, layer) => {
            for (const flat of flattenStyleSheet(sheet, message => this.warn(message))) {
                for (const rule of this.makeRules(flat, layer, (selector, names) => this.addBaseNames(selector, names)))
                    this.indexRule(rule);
            }
        });
        this.throwIfExtendsCycle();
    }

    /** Computes the style of a node. Pass the computed style of its parent if you have it;
     *  otherwise the engine computes the styles of all ancestors. Style objects are cached;
     *  replace a node's style object when its declarations change. */
    computeStyle(node: StyledNode,
                 parentStyle: ComputedStyle | undefined = node.parent && this.computeStyle(node.parent))
        : ComputedStyle {
        const winners = this.cascade(node);
        const parentInternals = parentStyle && internalsOf.get(parentStyle);
        const vars = computeCustomProperties(winners, parentInternals?.vars ?? new Map<string, string>());
        const parentFontSize = typeof parentStyle?.fontSize === 'number' ? parentStyle.fontSize : defaultFontSize;
        const env: NodeEnvironment = { winners, vars, parentStyle, parentInternals,
                                       context: this.lengthContext(parentFontSize, parentInternals?.rootFontSize) };
        const output: Record<string, ComputedValue | undefined> = Object.fromEntries(vars);
        const bounded: Array<[keyof typeof sizeBounds, BoundedLength]> = [];
        let lineHeightFactor: number | undefined;

        const fontSizeValue = this.computeLonghand('fontSize', env);
        const fontSize = typeof fontSizeValue === 'number' ? fontSizeValue : defaultFontSize;
        const rootFontSize = parentInternals?.rootFontSize ?? fontSize;
        env.context = this.lengthContext(fontSize, rootFontSize);
        const colorValue = this.computeLonghand('color', env);
        // A color that is not a number is `currentColor`, which means the parent's color here, or
        // the initial color, black
        const color = typeof colorValue === 'number' ? colorValue : parentStyle?.color ?? 0;
        for (const name of longhandNames) {
            output[name] = name === 'fontSize' ? fontSize : name === 'color' ? color
                : finish(name, this.computeLonghand(name, env));
        }

        for (const prefix of strokePrefixes) {
            if (output[prefix + 'Style'] === 'none')
                output[prefix + 'Width'] = 0;
        }
        for (const [size, value] of bounded)
            this.applyBounds(size, value, winners, output);
        this.addOtherProperties(env, output);

        const style = Object.freeze(output) as ComputedStyle;
        internalsOf.set(style, { rootFontSize, lineHeightFactor, vars });
        return style;

        /** Turns a parsed value into a computed value, using what is known about the node. */
        function finish(name: LonghandName, value: ParsedValue): ComputedValue {
            if (value === 'currentcolor')
                return color;
            if (typeof value === 'object' && 'factor' in value) {
                lineHeightFactor = value.factor;
                return value.factor * fontSize;
            }
            if (typeof value === 'object' && 'value' in value) {
                if (name === 'width' || name === 'height')
                    bounded.push([name, value]);
                return value.value;
            }
            return value;
        }
    }

    private lengthContext(fontSize: number, rootFontSize = fontSize): LengthContext {
        return { fontSize, rootFontSize, viewportWidth: this.viewport.width, viewportHeight: this.viewport.height };
    }

    /** Finds the declaration that wins for each property of a node: the one in the latest layer,
     *  then with the most specific selector, then the latest in source order. */
    private cascade(node: StyledNode): Map<string, Winner> {
        const winners = new Map<string, Winner>();
        const namesOf = (n: StyledNode) => this.namesOf(n);
        const consider = (rule: IndexedRule, scope?: StyledNode, ownerDistance = 0) => {
            if (matchesSelector(rule.selector, node, scope, namesOf)) {
                for (const declaration of rule.declarations) {
                    const current = winners.get(declaration.property);
                    if (!current || beats(rule, declaration, ownerDistance, current))
                        winners.set(declaration.property, { rule, declaration, ownerDistance });
                }
            }
        };
        const keys = ['*', ...(node.part !== undefined ? [`part:${node.part}`] : []), ...this.namesOf(node)];
        for (const key of keys) {
            for (const rule of this.ruleIndex.get(key) ?? [])
                consider(rule);
        }
        let ownerDistance = 0;
        for (let owner: StyledNode | undefined = node; owner; owner = owner.parent, ownerDistance++) {
            for (const rule of owner.style ? this.nodeStyleRulesOf(owner.style).rules : [])
                consider(rule, owner, ownerDistance);
        }
        return winners;
    }

    /** Gets the type and classes of a node, plus everything they extend. */
    private namesOf(node: StyledNode): Set<string> {
        const names = new Set<string>();
        const add = (name: string) => {
            if (!names.has(name)) {
                names.add(name);
                for (const base of this.baseNames.get(name) ?? [])
                    add(base);
            }
        };
        if (node.type)
            add(node.type);
        for (const className of node.classes ?? [])
            add('.' + className);
        for (const name of node.style ? this.nodeStyleRulesOf(node.style).names : [])
            add(name);
        return names;
    }

    private computeLonghand(name: LonghandName, env: NodeEnvironment): ParsedValue {
        const info = longhands[name];
        const declaration = env.winners.get(name)?.declaration;
        const text = declaration && this.resolveText(declaration, env);
        const keyword = text?.trim().toLowerCase();
        if (text !== undefined && !cssWideKeywords.has(keyword!)) {
            const value = parsePropertyValue(name, text, env.context);
            if (value !== undefined)
                return value;
            this.warn(describeInvalidValue(name, text)
                + (text === declaration!.text ? '' : ` (from ${JSON.stringify(declaration!.text)})`));
        }
        // Values invalid after var() substitution act like `unset`; earlier invalid values were skipped.
        const inherits = keyword === 'inherit' || (keyword !== 'initial' && 'inherited' in info);
        return inherits && env.parentStyle ? inheritedValue(name, env) : longhandInitial(name, env);
    }

    /** Gets the text of a declaration after `var()` substitution, picking a shorthand's part for the
     *  longhand. Returns undefined if a variable is missing or the shorthand is invalid. */
    private resolveText(declaration: Declaration, env: NodeEnvironment): string | undefined {
        const text = substituteVars(declaration.text, name => env.vars.get(name));
        if (text === undefined) {
            this.warn(`Unresolved var() in ${declaration.property}: ${JSON.stringify(declaration.text)}`);
            return undefined;
        }
        if (declaration.shorthand === undefined || cssWideKeywords.has(text.trim().toLowerCase()))
            return text;
        const name = declaration.shorthand;
        const values = expandShorthand(name, text, env.context);
        if (values === undefined)
            this.warn(describeInvalidValue(name, text));
        const index = shorthands[name].longhands.findIndex(longhand => longhand === declaration.property);
        return values && (values[index] ?? 'initial');
    }

    /** Applies the minimum and maximum from a width or height such as `min(100%, 600px)`, unless the
     *  node's style already sets that minimum or maximum. */
    private applyBounds(size: keyof typeof sizeBounds, value: BoundedLength, winners: ReadonlyMap<string, Winner>,
                        output: Record<string, ComputedValue | undefined>): void {
        const [minName, maxName] = sizeBounds[size];
        for (const [bound, name] of [[value.min, minName], [value.max, maxName]] as const) {
            if (bound !== undefined) {
                if (winners.has(name))
                    this.warn(`${size} needs ${name} for min(), max() or clamp(), but ${name} is already set, `
                        + 'so that limit is ignored');
                else
                    output[name] = bound;
            }
        }
    }

    /** Adds extra and unknown properties as text, and inherits extra properties that inherit. */
    private addOtherProperties(env: NodeEnvironment, output: Record<string, ComputedValue | undefined>): void {
        const properties = new Set([...env.winners.keys(), ...Object.keys(this.options.extraProperties ?? {})]);
        for (const property of properties) {
            if (!isLonghandName(property) && !property.startsWith('--')) {
                const declaration = env.winners.get(property)?.declaration;
                const text = declaration && this.resolveText(declaration, env)?.trim();
                const keyword = text?.toLowerCase();
                const inherited = this.options.extraProperties?.[property]?.inherited;
                output[property] = text !== undefined && !cssWideKeywords.has(keyword!) ? text
                    : keyword === 'inherit' || keyword !== 'initial' && inherited
                        ? env.parentStyle?.[property] : undefined;
            }
        }
    }

    /** Turns a flattened rule into rules with parsed selectors and validated declarations. */
    private makeRules(flat: FlatRule, layer: number, onExtends: (selector: string, names: readonly string[]) => void)
        : IndexedRule[] {
        const declarations = this.makeDeclarations(flat.declarations);
        const rules: IndexedRule[] = [];
        const selectors = flat.selectors.map(text => ({ text, selector: this.tryParseSelector(text) }));
        if (selectors.some(({ selector }) => selector === undefined))
            return rules;
        for (const { text, selector } of selectors) {
            if (selector) {
                if (flat.extendsNames.length)
                    onExtends(text, flat.extendsNames);
                if (declarations.length)
                    rules.push({ selector, layer, declarations });
            }
        }
        return rules;
    }

    private makeDeclarations(pairs: FlatRule['declarations']): Declaration[] {
        const declarations: Declaration[] = [];
        for (const [property, value] of pairs.flatMap(pair => rewriteDeclaration(...pair))) {
            const order = this.nextOrder++;
            const text = toText(property, value);
            const problem = this.findProblem(property, text);
            if (problem)
                this.warn(problem);
            if (isShorthandName(property)) {
                if (!problem) {
                    for (const longhand of shorthands[property].longhands)
                        declarations.push({ property: longhand, text, shorthand: property, order });
                }
            } else if (!problem || !this.isKnownProperty(property)) {
                declarations.push({ property, text, order });
            }
        }
        return declarations;
    }

    /** Describes what is wrong with a declaration, if anything can be known before `var()`
     *  substitution. An unknown property is a problem, but its value is kept anyway. */
    private findProblem(property: string, text: string): string | undefined {
        const context = this.lengthContext(defaultFontSize);
        const invalid = describeInvalidValue(property, text);
        if (!this.isKnownProperty(property))
            return `Unknown style property ${JSON.stringify(property)}`;
        if (/var\(/i.test(text) || cssWideKeywords.has(text.trim().toLowerCase()) || property.startsWith('--'))
            return undefined;
        if (isLonghandName(property))
            return parsePropertyValue(property, text, context) === undefined ? invalid : undefined;
        if (isShorthandName(property))
            return expandShorthand(property, text, context) === undefined ? invalid : undefined;
        return undefined;
    }

    private isKnownProperty(property: string): boolean {
        return property.startsWith('--') || isLonghandName(property) || isShorthandName(property)
            || Object.prototype.hasOwnProperty.call(this.options.extraProperties ?? {}, property);
    }

    private nodeStyleRulesOf(style: StyleProperties): NodeStyleRules {
        let rules = this.nodeStyles.get(style);
        if (!rules) {
            const names: string[] = [];
            const addNames = (selector: string, extended: readonly string[]) => {
                if (selector === '&')
                    names.push(...this.validNames(extended));
                else
                    this.warn('extends can name classes and types only at the top of a node\'s style, '
                        + `not in ${selector}`);
            };
            const flat = flattenNodeStyle(style, message => this.warn(message));
            rules = { rules: flat.flatMap(rule => this.makeRules(rule, this.nodeStyleLayer, addNames)), names };
            this.nodeStyles.set(style, rules);
        }
        return rules;
    }

    private addBaseNames(selector: string, names: readonly string[]): void {
        if (simpleNamePattern.test(selector))
            this.baseNames.set(selector, [...this.baseNames.get(selector) ?? [], ...this.validNames(names)]);
        else
            this.warn('extends can name classes and types only in a rule for a single class or type, '
                + `not in ${selector}`);
    }

    private validNames(names: readonly string[]): string[] {
        const valid = names.filter(name => simpleNamePattern.test(name));
        if (valid.length < names.length)
            this.warn('extends names must be classes such as ".button" or types such as "TextBox": '
                + names.join(', '));
        return valid;
    }

    private indexRule(rule: IndexedRule): void {
        const last = rule.selector.compounds[rule.selector.compounds.length - 1];
        const key = last.part !== undefined ? `part:${last.part}` : last.type ?? last.classNames[0] ?? '*';
        this.ruleIndex.set(key, [...this.ruleIndex.get(key) ?? [], rule]);
    }

    private throwIfExtendsCycle(): void {
        const finished = new Set<string>();
        const visit = (name: string, path: readonly string[]) => {
            if (path.includes(name))
                throw new Error(`extends forms a cycle: ${[...path, name].join(' -> ')}`);
            if (!finished.has(name)) {
                for (const base of this.baseNames.get(name) ?? [])
                    visit(base, [...path, name]);
                finished.add(name);
            }
        };
        for (const name of this.baseNames.keys())
            visit(name, []);
    }

    private tryParseSelector(text: string): Selector | undefined {
        try {
            return parseSelector(text);
        } catch (e) {
            this.warn(e instanceof Error ? e.message : String(e));
            return undefined;
        }
    }

    private warn(message: string): void {
        if (!this.reported.has(message)) {
            this.reported.add(message);
            this.options.onWarning?.(message);
        }
    }
}

/** Computes a node's custom properties, resolving variables before children inherit them.
 *  A cyclic custom property is invalid even when it has a fallback or an inherited value. */
function computeCustomProperties(winners: ReadonlyMap<string, Winner>, parentVars: ReadonlyMap<string, string>)
    : Map<string, string> {
    const vars = new Map(parentVars);
    const pending = new Map([...winners].filter(([name]) => name.startsWith('--'))
        .map(([name, winner]) => [name, winner.declaration.text.trim()]));
    // CSS counts references in unused fallbacks, so detect cycles before substituting any values.
    const dependencies = new Map([...pending].map(([name, text]) => [name, getVarReferences(text)]));
    for (const name of pending.keys()) {
        if (dependsOn(name, name, new Set())) {
            pending.delete(name);
            vars.delete(name);
        }
    }
    for (const name of [...pending.keys()])
        resolve(name);
    return vars;

    function resolve(name: string): string | undefined {
        const text = pending.get(name);
        if (text !== undefined) {
            const keyword = text.toLowerCase();
            const value = keyword === 'initial' ? undefined
                : keyword === 'inherit' || keyword === 'unset' ? parentVars.get(name)
                : substituteVars(text, resolve);
            pending.delete(name);
            if (value === undefined)
                vars.delete(name);
            else
                vars.set(name, value);
        }
        return vars.get(name);
    }

    function dependsOn(name: string, target: string, visited: Set<string>): boolean {
        if (!visited.has(name)) {
            visited.add(name);
            return (dependencies.get(name) ?? []).some(reference => reference === target
                || dependsOn(reference, target, visited));
        }
        return false;
    }
}

/** Compares declarations by layer, specificity and source order. Node-style source order puts
 *  ancestor styles before descendant styles, regardless of when each style was compiled. */
function beats(rule: IndexedRule, declaration: Declaration, ownerDistance: number, current: Winner): boolean {
    const other = current.rule;
    return rule.layer !== other.layer ? rule.layer > other.layer
        : rule.selector.specificity !== other.selector.specificity
            ? rule.selector.specificity > other.selector.specificity
        : ownerDistance !== current.ownerDistance ? ownerDistance < current.ownerDistance
        : declaration.order > current.declaration.order;
}

function inheritedValue(name: LonghandName, env: NodeEnvironment): ParsedValue {
    const factor = env.parentInternals?.lineHeightFactor;
    return name === 'lineHeight' && factor !== undefined ? { factor } : env.parentStyle![name];
}

function longhandInitial(name: LonghandName, env: NodeEnvironment): ParsedValue {
    return parsePropertyValue(name, longhands[name].initial, env.context)!;
}

function toText(property: string, value: StyleValue): string {
    value = formatIfColor(property, value);
    return typeof value === 'number' && areNumbersPixels(property) ? `${value}px` : String(value);
}

function describeInvalidValue(property: string, text: string): string {
    const mayNameColor = /color$|^(border|outline|textDecoration)/i.test(property) && /(^|\s)[a-z]+$/i.test(text);
    return `Invalid value for ${property}: ${JSON.stringify(text)}`
        + (mayNameColor ? ' (names of colors other than black and white need @loyc/hydral/css/namedColors)' : '');
}
