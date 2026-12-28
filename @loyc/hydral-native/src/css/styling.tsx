import { formatColorCode } from '@loyc/hydral';
import {
    addStyleProperties, getDefaultStyles, isColorProperty, parseColor, parseTransition, StyleEngine,
    watchStyleAdditions,
    type AddedPropertyInfo, type ComputedStyle, type StyleSheet,
} from '@loyc/hydral/css';
import { m } from '@loyc/hydral/react';
import { makeEngineStyler, type StyledPartBase, wrapBareText } from '@loyc/hydral/impl';
import { type ReactElement, type ReactNode } from 'react';
import {
    Dimensions, Platform, Text as NativeText, useWindowDimensions, type TextProps, type TextStyle,
    type ViewProps, type ViewStyle,
} from 'react-native';

import { Text, View } from '../basics/animatable.js';
import { defaultSheet } from './defaults.js';

export { getPositionStates, getStyleExtending } from '@loyc/hydral/impl';

// How the React Native head styles its widgets. React Native has no CSS, so `StyleEngine` from
// @loyc/hydral/css computes each node's style from the head's default style sheet and the app's
// themes (through the core's `makeEngineStyler`, which tells every node its ancestors, since text
// styles do not inherit outside <Text> in React Native), and `toViewStyle` and `toTextStyle` turn
// the result into React Native styles.

/** A styled node (a widget's root or a part of it), with its computed style. */
export interface StyledPart extends StyledPartBase<StyledPart> {
    /** The computed style as a React Native style for a View. */
    readonly view: ViewStyle;
    /** The text properties of the computed style, for a Text. */
    readonly font: TextStyle;
    /** `view` and `font` together, for a Text that is this node. */
    readonly text: TextStyle;
    /** Limits this node's text to one line when `whiteSpace` is `nowrap` (see `toTextLines`).
     *  React Native applies these props only to a Text with no Text ancestor. */
    readonly lines: TextLines;
    /** Makes this node the parent of the widgets in `children`, which go in a View. Bare text goes
     *  in a <Text> with this node's text style; in a block, adjacent inline elements join it. */
    provideToView(children: ReactNode): ReactNode;
    /** Makes this node the parent of the widgets in `children`, which go in a Text. */
    provideToText(children: ReactNode): ReactNode;
}

/** The props of a Text that limit its lines, which React Native has instead of the
 *  `whiteSpace` and `textOverflow` styles. */
export type TextLines = Pick<TextProps, 'numberOfLines' | 'ellipsizeMode'>;

const themes: StyleSheet[] = [];
let engine: StyleEngine | undefined;
watchStyleAdditions(() => { engine = undefined; });
// Yoga defaults alignContent to flex-start; the engine defaults it to stretch.
const initialStyle: ComputedStyle = { ...new StyleEngine([]).computeStyle({}), alignContent: 'flex-start' };

/** Adds a theme: a style sheet whose rules beat the default styles (and earlier themes)
 *  regardless of specificity. Returns a function that removes the theme. Widgets restyle when
 *  they next render. */
export function installTheme(sheet: StyleSheet): () => void {
    themes.push(sheet);
    engine = undefined;
    return () => {
        const index = themes.indexOf(sheet);
        if (index >= 0) {
            themes.splice(index, 1);
            engine = undefined;
        }
    };
}

/** How `addNativeProperties` gives a CSS property to React Native. The functions get the property's
 *  computed value as text, and run only on nodes that have one. */
export interface NativePropertyInfo extends AddedPropertyInfo {
    /** Makes styles for the View (or Text) of a node. */
    toView?(value: string): ViewStyle | undefined;
    /** Makes styles for text. Text that inherits the property needs `inherited` too. */
    toText?(value: string): TextStyle | undefined;
}

const nativeProperties = new Map<string, NativePropertyInfo>();

/** Supports more CSS properties, by turning them into React Native styles, which override those of
 *  other properties. For TypeScript, also add the properties to `StyleExtras` of
 *  `@loyc/hydral/css`. To make other CSS of a property, use `addStyleRewrites` instead.
 *  @example
 *      addNativeProperties({
 *          elevation: { toView: value => ({ elevation: parseFloat(value) }) },
 *          userSelect: { inherited: true, toText: value => ({ userSelect: value as TextStyle['userSelect'] }) },
 *      }); */
export function addNativeProperties(added: { readonly [property: string]: NativePropertyInfo }): void {
    for (const [property, info] of Object.entries(added))
        nativeProperties.set(property, info);
    addStyleProperties(added);
}

/** Gets the style engine, creating it when the style sheets or the window's size have changed. */
export function getEngine(): StyleEngine {
    const viewport = Dimensions.get('window');
    if (!engine || engine.viewport.width !== viewport.width || engine.viewport.height !== viewport.height) {
        engine = new StyleEngine([defaultSheet, ...getDefaultStyles(), ...themes], {
            viewport,
            onWarning: message => console.warn(`@loyc/hydral-native: ${message}`),
        });
    }
    return engine;
}

const styler = makeEngineStyler<StyledPart>({
    name: '@loyc/hydral-native',
    useEngine() {
        // Widgets render again, and restyle, when the window's size changes
        useWindowDimensions();
        return getEngine();
    },
    makePart(base) {
        const { computed } = base;
        const view = toViewStyle(computed), font = toTextStyle(computed), lines = toTextLines(computed);
        return {
            ...base, view, font, lines,
            text: { ...view, ...font },
            provideToView(children: ReactNode) {
                return base.provide(wrapBareText(children, run => <Text style={font} {...lines}>{run}</Text>,
                                                 computed.display === 'block' ? isInlineElement : undefined));
            },
            provideToText: base.provide,
        };
    },
});

/** See `EngineStyler` in @loyc/hydral/react. */
export const { useWidgetStyle, usePart, usePartIfNamed, givePositionStates } = styler;

/** Identifies native text elements that `provideToView` can include in a block's paragraph. */
function isInlineElement(element: ReactElement): boolean {
    return element.type === m.Span || element.type === m.Link || element.type === Text
        || element.type === NativeText;
}

/** Turns the layout and box properties of a computed style into a React Native View style (with the
 *  CSS property `transition`, if any, for the components of basics/animatable.tsx),
 *  leaving out values that match React Native's defaults. A block (`display: 'block'`) ignores
 *  the flex container properties, as in CSS, so that it is a column whose children stretch, and so
 *  does a grid, which lays out its cells itself. */
export function toViewStyle(c: ComputedStyle): ViewStyle {
    const style: Record<string, unknown> = {};
    const transitions = parseTransition(c.transition);
    const ignored = c.display === 'block' || c.display === 'grid' ? flexContainerProperties : undefined;
    for (const name of viewProperties) {
        const value = c[name];
        // A transition needs the initial values too, such as a background's transparent color
        const isAnimated = typeof value === 'number' && (transitions.has(name) || transitions.has('all'));
        if (value !== undefined && !ignored?.has(name) && (value !== initialStyle[name] || isAnimated))
            style[name] = typeof value === 'number' && isColorProperty(name) ? formatColorCode(value) : value;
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
    if (transitions.size)
        style.transition = c.transition;
    return addNativeStyles(style as ViewStyle, c, 'toView');
}

/** Turns supported computed text properties into a React Native Text style. In nested Text,
 *  omitted properties retain native inheritance: `lineHeight: 'normal'`, for example, cannot
 *  reset a parent's numeric line height. */
export function toTextStyle(c: ComputedStyle): TextStyle {
    const style: { -readonly [K in keyof TextStyle]: TextStyle[K] } = {
        color: formatColorCode(c.color),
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
    if (parseTransition(c.transition).size)
        Object.assign(style, { transition: c.transition });
    return addNativeStyles(style, c, 'toText');
}

/** Adds the styles of `c`'s properties that were given to `addNativeProperties` to `style`. */
function addNativeStyles<S extends ViewStyle | TextStyle>(style: S, c: ComputedStyle, method: 'toView' | 'toText'): S {
    for (const [property, info] of nativeProperties) {
        if (c[property] !== undefined)
            Object.assign(style, info[method]?.(String(c[property])));
    }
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
        result += text.slice(done, start)
            + (typeof color === 'number' ? formatColorCode(color) : text.slice(start, end));
        done = end;
    }
    return result + text.slice(done);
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
