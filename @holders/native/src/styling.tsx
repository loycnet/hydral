import {
    parseColor, StyleEngine, type ComputedStyle, type ComputedValue, type Rgba, type StyledNode, type StyleProperties,
    type StyleSheet,
} from '@holders/core/css';
import { getClassNames, m, wrapBareText, type WidgetProps } from '@holders/core/react';
import {
    Children, cloneElement, createContext, Fragment, isValidElement, useContext, useMemo, type ReactElement,
    type ReactNode,
} from 'react';
import {
    Dimensions, Platform, Text, useWindowDimensions, View, type TextProps, type TextStyle, type ViewProps,
    type ViewStyle,
} from 'react-native';

import { defaultSheet } from './defaults.js';

// How the React Native head styles its widgets. React Native has no CSS, so `StyleEngine` from
// @holders/core/css computes each node's style from the head's default style sheet and the app's
// themes, and `toViewStyle` and `toTextStyle` turn the result into React Native styles. Since text
// styles do not inherit outside <Text> in React Native, the engine does the inheriting: every node
// knows its ancestors, through `NodeContext` across widgets and through `StyledPart.part()` within
// one widget.

/** A styled node (a widget's root or a part of it), with its computed style. */
export interface StyledPart {
    readonly node: StyledNode;
    readonly computed: ComputedStyle;
    /** The computed style as a React Native style for a View. */
    readonly view: ViewStyle;
    /** The text properties of the computed style, for a Text. */
    readonly font: TextStyle;
    /** `view` and `font` together, for a Text that is this node. */
    readonly text: TextStyle;
    /** Limits this node's text to one line when `whiteSpace` is `nowrap` (see `toTextLines`).
     *  React Native applies these props only to a Text with no Text ancestor. */
    readonly lines: TextLines;
    /** Styles a part of this node, such as `'label'`, with states of its own if given, and the
     *  classes and style in `own`, such as a SplitPane's settings for a pane. */
    part(name: string, states?: readonly string[], own?: WidgetProps): StyledPart;
    /** Makes this node the parent of the widgets in `children`, which go in a View. Bare text goes
     *  in a <Text> with this node's text style; in a block, adjacent inline elements join it. */
    provideToView(children: ReactNode): ReactNode;
    /** Makes this node the parent of the widgets in `children`, which go in a Text. */
    provideToText(children: ReactNode): ReactNode;
}

/** The props of a Text that limit its lines, which React Native has instead of the
 *  `whiteSpace` and `textOverflow` styles. */
export type TextLines = Pick<TextProps, 'numberOfLines' | 'ellipsizeMode'>;

const NodeContext = createContext<StyledPart | undefined>(undefined);
/** The position states that `givePositionStates` gives a widget whose parent is `parent`. */
const PositionContext = createContext<{ parent: StyledPart; states: readonly string[] } | undefined>(undefined);
const themes: StyleSheet[] = [];
/** The children styled so far of each styled node (or of `topLevel`). Nodes with
 *  the same parent, type, classes, states and style object share a StyledPart, so that a form of
 *  many TextBoxes computes their styles once. */
let childCache = new WeakMap<object, Map<string, StyledPart>>();
const topLevel = {};
const styleIds = new WeakMap<StyleProperties, number>();
/** Changes whenever the style sheets change, so that widgets that render again restyle. */
let sheetVersion = 0;
let nextStyleId = 0;
let engine: StyleEngine | undefined;
// Yoga defaults alignContent to flex-start; the engine defaults it to stretch.
const initialStyle: ComputedStyle = { ...new StyleEngine([]).computeStyle({}), alignContent: 'flex-start' };

/** Adds a theme: a style sheet whose rules beat the head's defaults (and earlier themes)
 *  regardless of specificity. Returns a function that removes the theme. Widgets restyle when
 *  they next render. */
export function installTheme(sheet: StyleSheet): () => void {
    themes.push(sheet);
    resetEngine();
    return () => {
        const index = themes.indexOf(sheet);
        if (index >= 0) {
            themes.splice(index, 1);
            resetEngine();
        }
    };
}

/** Computes the style of a widget's root using its `type`, `className`, `class`, `style` and states
 *  (including those from `givePositionStates`). Its parent is the nearest enclosing styled node. */
export function useWidgetStyle(type: string, p: Pick<WidgetProps, 'className' | 'class' | 'style'>,
    states?: readonly string[]): StyledPart {
    const parent = useContext(NodeContext);
    const position = useContext(PositionContext);
    const { width, height } = useWindowDimensions();
    getEngine();
    if (position && position.parent === parent)
        states = [...states ?? [], ...position.states];
    const statesKey = states?.join(' ') ?? '', classNames = getClassNames(p);
    return useMemo(() => {
        const key = JSON.stringify([type, classNames, statesKey, p.style && getStyleId(p.style)]);
        return getChild(parent, key, () => ({
            type, classes: splitClasses(classNames), states: new Set(states), style: p.style, parent: parent?.node,
        }));
        // `states` is represented by `statesKey`, and `sheetVersion` makes the widget restyle
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [type, classNames, p.style, statesKey, parent, sheetVersion, width, height]);
}

/** Styles a part of the nearest enclosing styled node, such as the `input` part of the frame in
 *  which an editor's Field puts its control. */
export function usePart(name: string, states?: readonly string[]): StyledPart {
    const parent = useContext(NodeContext);
    if (!parent)
        throw new Error(`@holders/native: the part "${name}" has no styled node around it`);
    return parent.part(name, states);
}

/** Like `usePart`, but for an optional part: gets undefined when `name` is. */
export function usePartIfNamed(name: string | undefined, states?: readonly string[]): StyledPart | undefined {
    const parent = useContext(NodeContext);
    return name === undefined ? undefined : parent?.part(name, states);
}

/** Gives the widgets among `children` the states `first-child`, `last-child` and `only-child`
 *  (see `getPositionStates`), which browsers track but React Native cannot, so that a container
 *  such as ButtonBar can style its first and last children as the HTML head does
 *  (`'& > Button:first-child'`). `parent` is the container's node, which must provide itself to
 *  the children (`provideToView`); only widgets whose parent node is `parent` take the states,
 *  not the widgets inside them. Elements in fragments count as children, but a component that
 *  renders several widgets counts as one child, and all its widgets take its states. Bare text
 *  does not count. */
export function givePositionStates(parent: StyledPart, children: ReactNode): ReactNode {
    const nodes = flattenFragments(children);
    const count = nodes.filter(node => isValidElement(node)).length;
    let index = 0;
    return nodes.map(node => !isValidElement(node) ? node :
        <PositionContext.Provider key={node.key} value={{ parent, states: getPositionStates(index++, count) }}>
            {node}
        </PositionContext.Provider>);
}

/** Gets the position states of child number `index` among `count` children: `first-child`,
 *  `last-child`, and `only-child` (which comes with both of the others). */
export function getPositionStates(index: number, count: number): string[] {
    return count === 1 ? ['first-child', 'last-child', 'only-child']
        : index === 0 ? ['first-child'] : index === count - 1 ? ['last-child'] : [];
}

/** Gets the style engine, creating it when the style sheets have changed. */
export function getEngine(): StyleEngine {
    const viewport = Dimensions.get('window');
    if (!engine) {
        engine = new StyleEngine([defaultSheet, ...themes], {
            viewport,
            onWarning: message => console.warn(`@holders/native: ${message}`),
        });
    } else if (engine.viewport.width !== viewport.width || engine.viewport.height !== viewport.height) {
        childCache = new WeakMap();
        sheetVersion++;
        engine.viewport = viewport;
    }
    return engine;
}

/** Lists `children` with the children of fragments in place of the fragments, keeping the
 *  keys of elements unique. */
function flattenFragments(children: ReactNode, keyPrefix = ''): ReactNode[] {
    return Children.toArray(children).flatMap(child =>
        !isValidElement<{ children?: ReactNode }>(child) ? [child]
            : child.type === Fragment ? flattenFragments(child.props.children, keyPrefix + child.key + '/')
            : [keyPrefix ? cloneElement(child, { key: keyPrefix + child.key }) : child]);
}

function resetEngine() {
    engine = undefined;
    childCache = new WeakMap();
    sheetVersion++;
}

/** Gets the StyledPart of a child of `parent` (a root, if undefined) from the cache, or makes it. */
function getChild(parent: StyledPart | undefined, key: string, makeNode: () => StyledNode): StyledPart {
    const owner = parent?.computed ?? topLevel;
    let children = childCache.get(owner);
    if (!children)
        childCache.set(owner, children = new Map());
    let child = children.get(key);
    if (!child) {
        // A widget whose `style` is a new object on every render would fill the cache
        if (children.size >= 500)
            children.clear();
        const node = makeNode();
        child = makeStyledPart(node, getEngine().computeStyle(node, parent?.computed));
        children.set(key, child);
    }
    return child;
}

function splitClasses(classNames: string | undefined): string[] | undefined {
    return classNames?.split(/\s+/).filter(Boolean);
}

/** Identifies native text elements that `provideToView` can include in a block's paragraph. */
function isInlineElement(element: ReactElement): boolean {
    return element.type === m.Span || element.type === Text;
}

function getStyleId(style: StyleProperties): number {
    let id = styleIds.get(style);
    if (id === undefined)
        styleIds.set(style, id = ++nextStyleId);
    return id;
}

function makeStyledPart(node: StyledNode, computed: ComputedStyle): StyledPart {
    const view = toViewStyle(computed), font = toTextStyle(computed), lines = toTextLines(computed);
    const styled: StyledPart = {
        node, computed, view, font, lines,
        text: { ...view, ...font },
        part(name: string, states?: readonly string[], own?: WidgetProps) {
            const classNames = own && getClassNames(own);
            const ownKey = own ? JSON.stringify([classNames, own.style && getStyleId(own.style)]) : '';
            return getChild(styled, `:${name} ${states?.join(' ') ?? ''} ${ownKey}`, () => ({
                part: name, classes: splitClasses(classNames), states: new Set(states), style: own?.style,
                parent: node,
            }));
        },
        provideToView(children: ReactNode) {
            return styled.provideToText(wrapBareText(children, run => <Text style={font} {...lines}>{run}</Text>,
                                                     computed.display === 'block' ? isInlineElement : undefined));
        },
        provideToText(children: ReactNode) {
            return <NodeContext.Provider value={styled}>{children}</NodeContext.Provider>;
        },
    };
    return styled;
}

/** Turns the layout and box properties of a computed style into a React Native View style,
 *  leaving out values that match React Native's defaults. A block (`display: 'block'`) ignores
 *  the flex container properties, as in CSS, so that it is a column whose children stretch, and so
 *  does a grid, which lays out its cells itself. */
export function toViewStyle(c: ComputedStyle): ViewStyle {
    const style: Record<string, unknown> = {};
    const ignored = c.display === 'block' || c.display === 'grid' ? flexContainerProperties : undefined;
    for (const name of viewProperties) {
        const value = c[name];
        if (value !== undefined && !ignored?.has(name) && !isSameValue(value, initialStyle[name]))
            style[name] = toNativeValue(value);
    }
    // A border color matters only where there is a border
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        if (!c[`border${side}Width`])
            delete style[`border${side}Color`];
    }
    if (c.display === 'none')
        style.display = 'none';
    if (c.overflow !== 'visible')
        style.overflow = 'hidden';
    // React Native has one border style for all sides
    const borderStyle = [c.borderTopStyle, c.borderRightStyle, c.borderBottomStyle, c.borderLeftStyle]
        .find(s => s !== 'none' && s !== undefined);
    if (borderStyle !== undefined && borderStyle !== 'solid')
        style.borderStyle = borderStyle;
    for (const name of ['maxWidth', 'maxHeight'] as const) {
        if (style[name] === 'none')
            delete style[name];
    }
    for (const name of ['boxShadow', 'filter', 'transform'] as const) {
        const value = style[name];
        if (value === 'none')
            delete style[name];
        else if (typeof value === 'string')
            style[name] = replaceColorMixes(value);
    }
    return style as ViewStyle;
}

/** Turns supported computed text properties into a React Native Text style. In nested Text,
 *  omitted properties retain native inheritance: `lineHeight: 'normal'`, for example, cannot
 *  reset a parent's numeric line height. */
export function toTextStyle(c: ComputedStyle): TextStyle {
    const style: { -readonly [K in keyof TextStyle]: TextStyle[K] } = {
        color: toNativeValue(c.color) as string,
        fontSize: c.fontSize as number,
        fontWeight: String(c.fontWeight) as TextStyle['fontWeight'],
        fontStyle: c.fontStyle === 'normal' ? 'normal' : 'italic',
    };
    const family = getFontFamily(String(c.fontFamily));
    if (family)
        style.fontFamily = family;
    if (typeof c.lineHeight === 'number')
        style.lineHeight = c.lineHeight;
    if (typeof c.letterSpacing === 'number')
        style.letterSpacing = c.letterSpacing;
    if (c.textAlign !== undefined && c.textAlign !== 'start')
        style.textAlign = c.textAlign as TextStyle['textAlign'];
    if (c.textDecorationLine !== undefined && c.textDecorationLine !== 'none')
        style.textDecorationLine = c.textDecorationLine as TextStyle['textDecorationLine'];
    return style;
}

/** Turns `whiteSpace: 'nowrap'` into props that keep an outermost Text on one line, ending with an
 *  ellipsis if `textOverflow` is `ellipsis`. Returns no line limit otherwise. */
export function toTextLines(c: ComputedStyle): TextLines {
    return c.whiteSpace !== 'nowrap' ? {}
        : { numberOfLines: 1, ellipsizeMode: c.textOverflow === 'ellipsis' ? 'tail' : 'clip' };
}

const viewProperties = [
    'flexDirection', 'flexWrap', 'flexGrow', 'flexShrink', 'flexBasis', 'alignItems', 'alignSelf', 'alignContent',
    'justifyContent', 'rowGap', 'columnGap', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height',
    'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'aspectRatio',
    'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'paddingTop', 'paddingRight', 'paddingBottom',
    'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor',
    'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius',
    'zIndex', 'opacity', 'backgroundColor', 'boxShadow', 'filter', 'transform',
] as const;

const flexContainerProperties = new Set<string>([
    'flexDirection', 'flexWrap', 'alignItems', 'alignContent', 'justifyContent', 'rowGap', 'columnGap',
]);

/** Replaces each `color-mix(...)` in a raw value, such as a box shadow, with the color it makes,
 *  which React Native cannot compute itself. */
function replaceColorMixes(text: string): string {
    let result = '', done = 0;
    for (let start = text.indexOf('color-mix('); start >= 0; start = text.indexOf('color-mix(', done)) {
        let end = start + 'color-mix('.length, depth = 1;
        while (end < text.length && depth) {
            depth += text[end] === '(' ? 1 : text[end] === ')' ? -1 : 0;
            end++;
        }
        const color = parseColor(text.slice(start, end));
        result += text.slice(done, start) + (isRgba(color) ? toNativeValue(color) : text.slice(start, end));
        done = end;
    }
    return result + text.slice(done);
}

function toNativeValue(value: ComputedValue): unknown {
    return isRgba(value) ? `rgba(${value.r}, ${value.g}, ${value.b}, ${value.a})` : value;
}

function isSameValue(a: ComputedValue | undefined, b: ComputedValue | undefined): boolean {
    return isRgba(a) && isRgba(b) ? a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a : a === b;
}

function isRgba(value: unknown): value is Rgba {
    return typeof value === 'object' && value !== null && 'r' in value;
}

/** Picks the first family of a CSS font stack, mapping generic families to the platform's fonts;
 *  undefined means the platform's default font. */
function getFontFamily(stack: string): string | undefined {
    const first = stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
    if (first === 'sans-serif' || first === 'system-ui' || first === '')
        return undefined;
    if (first === 'monospace')
        return Platform.OS === 'ios' ? 'Menlo' : 'monospace';
    if (first === 'serif')
        return Platform.OS === 'ios' ? 'Times New Roman' : 'serif';
    return first;
}

const extendingStyles = new Map<string, WeakMap<StyleProperties, StyleProperties>>();
const noStyle: StyleProperties = {};

/** Adds `type` to the types that a widget's root counts as, as if `style` had `extends: [type]`,
 *  keeping the style object stable, so that the root's style is computed again only when its own
 *  style changes. An editor's root counts as a `Field` this way, and a MenuButton as a `Button`
 *  that counts as a `MenuButton`. */
export function getStyleExtending(type: string, style: StyleProperties | undefined): StyleProperties {
    let styles = extendingStyles.get(type);
    if (!styles)
        extendingStyles.set(type, styles = new WeakMap());
    let extended = styles.get(style ?? noStyle);
    if (!extended)
        styles.set(style ?? noStyle, extended = { ...style, extends: [type, ...style?.extends ?? []] });
    return extended;
}

/** Renders a Text as the part `part` of the nearest styled node. */
export function PartText({ part, children, ...p }: TextProps & { part: string }) {
    const styled = usePart(part);
    return <Text {...styled.lines} {...p} style={[styled.text, p.style]}>{styled.provideToText(children)}</Text>;
}

/** Renders a View as the part `part` of the nearest styled node. */
export function PartView({ part, children, ...p }: ViewProps & { part: string }) {
    const styled = usePart(part);
    return <View {...p} style={[styled.view, p.style]}>{styled.provideToView(children)}</View>;
}
