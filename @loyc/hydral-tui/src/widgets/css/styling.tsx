import { getDefaultStyles, StyleEngine, watchStyleAdditions, type StyleSheet } from '@loyc/hydral/css';
import { type ElementEventProps, type ElementProps, m } from '@loyc/hydral/react';
import { makeEngineStyler, pickElementEvents, type StyledPartBase, wrapBareText } from '@loyc/hydral/impl';
import { useState, type ReactElement, type ReactNode } from 'react';

import { Box, Text } from '../../host/components.js';
import { CellHeight, CellWidth, type HostProps, type HostStyle } from '../../host/nodes.js';
import { useTuiSession, type TuiContextValue } from '../../host/session.js';
import { pickTextStyle } from '../../host/text.js';
import { getDefaultSheet } from './defaults.js';

export { getPositionStates, getStyleExtending } from '@loyc/hydral/impl';

// How the terminal head styles its widgets: `StyleEngine` from @loyc/hydral/css computes each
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
watchStyleAdditions(() => { engines = new Map(); });

/** Adds a theme: a style sheet whose rules beat the default styles (and earlier themes)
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
export function getEngine(info: Pick<TuiContextValue, 'columns' | 'rows' | 'isDark'>): StyleEngine {
    const key = `${info.columns}x${info.rows}${info.isDark ? 'd' : 'l'}`;
    let engine = engines.get(key);
    if (!engine) {
        if (engines.size > 50)
            engines.clear();
        engine = new StyleEngine([getDefaultSheet(info.isDark), ...getDefaultStyles(), ...themes], {
            viewport: { width: info.columns * CellWidth, height: info.rows * CellHeight },
            onWarning: message => console.warn(`@loyc/hydral-tui: ${message}`),
        });
        engines.set(key, engine);
    }
    return engine;
}

const styler = makeEngineStyler<StyledPart>({
    name: '@loyc/hydral-tui',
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

/** See `EngineStyler` in @loyc/hydral/react. */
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
 *  `pickElementEvents`), and the host prop `pointerTarget`, which makes the widget's root a stop of
 *  pointer mode (docs/design/tui-head.md, S6.4) if the app gave the widget pointer handlers (other
 *  than the wheel's), or if `isPointerOnly` says that the widget's own pointer behavior has no
 *  keyboard equivalent; `p.pointerTarget` overrides that, and false also keeps the focusable nodes
 *  inside the root from being stops. Handlers in `except` still count when deciding whether the
 *  widget is a stop. */
export function pickEvents(p: Pick<ElementProps, 'pointerTarget'>, except?: readonly (keyof ElementEventProps)[],
                           isPointerOnly = false): ElementEventProps & Pick<HostProps, 'pointerTarget'> {
    const events = pickElementEvents(p, except);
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

/** Identifies elements that `provideToBox` can include in a block's paragraph: those that flow in
 *  text in HTML. */
function isInlineElement(element: ReactElement): boolean {
    switch (element.type) {
        case Text:
        case m.Span:
        case m.Link:
        case m.Icon:
        case m.Image:
        case m.Button:
        case m.InfoTip:
        case m.Svg:
            return true;
        default:
            return false;
    }
}
