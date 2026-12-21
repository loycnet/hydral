import { StyleEngine, type ComputedStyle, type StyleSheet } from '@loyc/hydra/css';
import {
    m, makeEngineStyler, pickWidgetEvents, wrapBareText, type StyledPartBase, type WidgetEvents, type WidgetProps,
} from '@loyc/hydra/react';
import { useState, type ReactElement, type ReactNode } from 'react';

import { Box, Text } from '../host/components.js';
import { cellHeight, cellWidth, type HostProps, type HostStyle } from '../host/nodes.js';
import { useTuiSession, type TuiSessionInfo } from '../host/session.js';
import { getDefaultSheet } from './defaults.js';

export { getPositionStates, getStyleExtending } from '@loyc/hydra/react';

// How the terminal head styles its widgets: `StyleEngine` from @loyc/hydra/css computes each
// node's style from the head's style sheet (dark or light, by the terminal's background) and the
// app's themes, through the core's `makeEngineStyler`, as in the React Native head. Host nodes take
// computed styles as they are; the host layer turns their pixels into cells. Each terminal size and
// background has its own engine, since `vw` and `vh` depend on the size; sessions of the same size
// share one.

/** A styled node (a widget's root or a part of it), with its computed style. */
export interface StyledPart extends StyledPartBase<StyledPart> {
    /** The computed style, for a Box or Text that is this node. */
    readonly style: HostStyle;
    /** The text properties of the style, for a Text inside this node (bare text among children). */
    readonly textStyle: HostStyle;
    /** Makes this node the parent of the widgets in `children`, which go in a Box. Bare text goes in
     *  a Text with this node's text style; in a block, adjacent inline elements join it. */
    provideToBox(children: ReactNode): ReactNode;
    /** Makes this node the parent of the widgets in `children`, which go in a Text. */
    provideToText(children: ReactNode): ReactNode;
}

const themes: StyleSheet[] = [];
let engines = new Map<string, StyleEngine>();

/** Adds a theme: a style sheet whose rules beat the head's defaults (and earlier themes)
 *  regardless of specificity. Returns a function that removes the theme. Widgets restyle when
 *  they next render. */
export function installTheme(sheet: StyleSheet): () => void {
    themes.push(sheet);
    engines = new Map();
    return () => {
        const index = themes.indexOf(sheet);
        if (index >= 0) {
            themes.splice(index, 1);
            engines = new Map();
        }
    };
}

/** Gets the style engine for a terminal's size and background. */
export function getEngine(info: Pick<TuiSessionInfo, 'columns' | 'rows' | 'isDark'>): StyleEngine {
    const key = `${info.columns}x${info.rows}${info.isDark ? 'd' : 'l'}`;
    let engine = engines.get(key);
    if (!engine) {
        if (engines.size > 50)
            engines.clear();
        engine = new StyleEngine([getDefaultSheet(info.isDark), ...themes], {
            viewport: { width: info.columns * cellWidth, height: info.rows * cellHeight },
            onWarning: message => console.warn(`@loyc/hydra-tui: ${message}`),
        });
        engines.set(key, engine);
    }
    return engine;
}

const styler = makeEngineStyler<StyledPart>({
    name: '@loyc/hydra-tui',
    useEngine: () => getEngine(useTuiSession()),
    makePart(base) {
        const style = base.computed, textStyle = pickTextStyle(base.computed);
        return {
            ...base, style, textStyle,
            provideToBox(children: ReactNode) {
                return base.provide(wrapBareText(children, run => <Text style={textStyle}>{run}</Text>,
                                                 style.display === 'block' ? isInlineElement : undefined));
            },
            provideToText: base.provide,
        };
    },
});

/** See `EngineStyler` in @loyc/hydra/react. */
export const { useWidgetStyle, usePart, usePartIfNamed, givePositionStates } = styler;

/** Renders a Text as the part `part` of the nearest styled node. */
export function PartText({ part, states, ...p }: HostProps & { part: string; states?: readonly string[] }) {
    const styled = usePart(part, states);
    return <Text {...p} style={p.style ? { ...styled.style, ...p.style } : styled.style}>
        {styled.provideToText(p.children)}
    </Text>;
}

/** Renders a Box as the part `part` of the nearest styled node. */
export function PartBox({ part, states, ...p }: HostProps & { part: string; states?: readonly string[] }) {
    const styled = usePart(part, states);
    return <Box {...p} style={p.style ? { ...styled.style, ...p.style } : styled.style}>
        {styled.provideToBox(p.children)}
    </Box>;
}

/** Lists the names of the states that are true, e.g. `['pressed']` for `{ pressed: true }`. */
export function getStates(states: Record<string, boolean | undefined>): string[] {
    return Object.keys(states).filter(name => states[name]);
}

/** Tracks whether the mouse hovers a node (its `hover` state), from its pointer events. */
export function useHovered() {
    const [hovered, setHovered] = useState(false);
    return [hovered, {
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => setHovered(false),
    }] as const;
}

/** Tracks whether the main mouse button is held on a node (its `pressed` state). */
export function usePressed() {
    const [pressed, setPressed] = useState(false);
    return [pressed, {
        onPointerDown: (e: { button: number }) => {
            if (e.button === 0)
                setPressed(true);
        },
        onPointerUp: () => setPressed(false),
        onPointerLeave: () => setPressed(false),
    }] as const;
}

/** Gets the event handlers among a widget's props, leaving out those in `except` (see
 *  `pickWidgetEvents`), and the host prop `pointerTarget`, which makes the widget's root a stop of
 *  pointer mode (docs/design/tui-head.md, S6.4) if the app gave the widget pointer handlers (other
 *  than the wheel's), or if `isPointerOnly` says that the widget's own pointer behavior has no
 *  keyboard equivalent; `p.pointerTarget` overrides that, and false also keeps the focusable nodes
 *  inside the root from being stops. Handlers in `except` still count when deciding whether the
 *  widget is a stop. */
export function pickEvents(p: Pick<WidgetProps, 'pointerTarget'>, except?: readonly (keyof WidgetEvents)[],
                           isPointerOnly = false): WidgetEvents & Pick<HostProps, 'pointerTarget'> {
    const events = pickWidgetEvents(p, except);
    const hasPointerHandlers = Object.entries(p).some(([name, handler]) =>
        pointerHandlerName.test(name) && typeof handler === 'function');
    return { ...events, pointerTarget: p.pointerTarget ?? ((hasPointerHandlers || isPointerOnly) || undefined) };
}

const pointerHandlerName = /^on(Click|ContextMenu|Pointer(Down|Up|Move|Over|Out|Enter|Leave))(Capture)?$/;

/** Tracks whether a node or one of its descendants has the focus (its `focus` state). */
export function useFocused() {
    const [focused, setFocused] = useState(false);
    return [focused, { onFocus: () => setFocused(true), onBlur: () => setFocused(false) }] as const;
}

const textProperties = ['color', 'fontWeight', 'fontStyle', 'textDecorationLine', 'textDecorationColor', 'textAlign',
                        'whiteSpace', 'textOverflow'];

/** Picks the text properties of a style, for bare text inside a node. */
function pickTextStyle(style: ComputedStyle): HostStyle {
    const picked: Record<string, ComputedStyle[string]> = {};
    for (const name of textProperties) {
        if (style[name] !== undefined)
            picked[name] = style[name];
    }
    return picked;
}

/** Identifies elements that `provideToBox` can include in a block's paragraph. */
function isInlineElement(element: ReactElement): boolean {
    return element.type === m.Span || element.type === m.Link || element.type === Text;
}
