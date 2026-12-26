import {
    Children, cloneElement, createContext, Fragment, isValidElement, useContext, useMemo, type ReactNode,
} from 'react';

import type { ComputedStyle, StyledNode, StyleProperties } from '../../css/types.js';
import type { ElementProps } from '../contracts/contracts.js';
import { getClassNames } from './styling.js';

// Styling for heads that do not render with a browser's CSS, such as the React Native and terminal
// heads: a `StyleEngine` from @loyc/hydral/css computes each node's style from the head's style
// sheet and the app's themes. Text styles inherit only through the engine, so every node must know
// its ancestors: across widgets through a context, and within one widget through `part()`. A head
// calls `makeEngineStyler` once, telling it how to get its engine and how to turn a computed style
// into the head's own kind of styled part (React Native styles, terminal cell styles...).

/** What a styler needs of a `StyleEngine`. This module does not import the engine, so that apps
 *  that use only the HTML heads never load it. */
export interface StyleComputer {
    computeStyle(node: StyledNode, parentStyle?: ComputedStyle): ComputedStyle;
}

/** The fields and methods that every head's styled part has. */
export interface StyledPartBase<P> {
    readonly node: StyledNode;
    readonly computed: ComputedStyle;
    /** Styles a part of this node, such as `'label'`, with states of its own if given, and the
     *  classes and style in `own`, such as a SplitPane's settings for a pane. */
    part(name: string, states?: readonly string[], own?: CoreStyleProps): P;
    /** Makes this node the parent of the widgets in `children` (as their styled ancestor). */
    provide(children: ReactNode): ReactNode;
}

/** The core props of an element that choose its style (`className`, `class`, `style`). */
export type CoreStyleProps = Pick<ElementProps, 'className' | 'class' | 'style'>;

/** What a head tells `makeEngineStyler`. */
export interface EngineStylerHead<P extends StyledPartBase<P>> {
    /** The head's package name, for error messages. */
    name: string;
    /** Gets the engine that styles the widgets being rendered. It must return a new object
     *  whenever styles must be computed again (after style sheets or the viewport change), since
     *  cached styles belong to the engine that computed them. Called during render, so it may use
     *  hooks (to re-render when the viewport changes, for example). */
    useEngine(): StyleComputer;
    /** Makes the head's styled part from the shared fields and methods in `base`. */
    makePart(base: StyledPartBase<P>): P;
}

/** The hooks of a head's styling (see `makeEngineStyler`). */
export interface EngineStyler<P extends StyledPartBase<P>> {
    /** Computes the style of a widget's root using its `type`, `className`, `class`, `style` and
     *  states (including those from `givePositionStates`). Its parent is the nearest enclosing
     *  styled node. */
    useWidgetStyle(type: string, p: CoreStyleProps, states?: readonly string[]): P;
    /** Styles a part of the nearest enclosing styled node, such as the `input` part of the frame in
     *  which an editor's Field puts its control. */
    usePart(name: string, states?: readonly string[]): P;
    /** Like `usePart`, but for an optional part: gets undefined when `name` is. */
    usePartIfNamed(name: string | undefined, states?: readonly string[]): P | undefined;
    /** Gives the widgets among `children` the states `first-child`, `last-child` and `only-child`
     *  (see `getPositionStates`), which browsers track but other platforms cannot, so that a
     *  container such as ButtonBar can style its first and last children as the HTML head does
     *  (`'& > Button:first-child'`). `parent` is the container's node, which must provide itself to
     *  the children; only widgets whose parent node is `parent` take the states, not the widgets
     *  inside them. Elements in fragments count as children, but a component that renders several
     *  widgets counts as one child, and all its widgets take its states. Bare text does not count. */
    givePositionStates(parent: P, children: ReactNode): ReactNode;
}

/** Makes the styling hooks of a head that computes styles with a `StyleEngine`. Nodes with the same
 *  parent, type, classes, states and style object share a styled part, so that a form of many
 *  TextBoxes computes their styles once. */
export function makeEngineStyler<P extends StyledPartBase<P>>(head: EngineStylerHead<P>): EngineStyler<P> {
    const NodeContext = createContext<P | undefined>(undefined);
    /** The position states that `givePositionStates` gives a widget whose parent is `parent`. */
    const PositionContext = createContext<{ parent: P; states: readonly string[] } | undefined>(undefined);
    /** For each engine, the children styled so far of each styled node's computed style (or of the
     *  engine itself, for widgets without a styled parent). */
    const caches = new WeakMap<StyleComputer, WeakMap<object, Map<string, P>>>();

    return {
        useWidgetStyle(type, p, states) {
            const parent = useContext(NodeContext);
            const position = useContext(PositionContext);
            const engine = head.useEngine();
            if (position && position.parent === parent)
                states = [...states ?? [], ...position.states];
            const statesKey = states?.join(' ') ?? '', classNames = getClassNames(p);
            return useMemo(() => {
                const key = JSON.stringify([type, classNames, statesKey, p.style && getStyleId(p.style)]);
                return getChild(engine, parent, key, () => ({
                    type, classes: splitClasses(classNames), states: new Set(states), style: p.style,
                    parent: parent?.node,
                }));
                // `states` is represented by `statesKey`
                // eslint-disable-next-line react-hooks/exhaustive-deps
            }, [type, classNames, p.style, statesKey, parent, engine]);
        },
        usePart(name, states) {
            const parent = useContext(NodeContext);
            if (!parent)
                throw new Error(`${head.name}: the part "${name}" has no styled node around it`);
            return parent.part(name, states);
        },
        usePartIfNamed(name, states) {
            const parent = useContext(NodeContext);
            return name === undefined ? undefined : parent?.part(name, states);
        },
        givePositionStates(parent, children) {
            const nodes = flattenFragments(children);
            const count = nodes.filter(node => isValidElement(node)).length;
            let index = 0;
            return nodes.map(node => !isValidElement(node) ? node :
                <PositionContext.Provider key={node.key} value={{ parent, states: getPositionStates(index++, count) }}>
                    {node}
                </PositionContext.Provider>);
        },
    };

    /** Gets the styled part of a child of `parent` (a root, if undefined) from the cache, or makes it. */
    function getChild(engine: StyleComputer, parent: P | undefined, key: string, makeNode: () => StyledNode): P {
        let cache = caches.get(engine);
        if (!cache)
            caches.set(engine, cache = new WeakMap());
        const owner = parent?.computed ?? engine;
        let children = cache.get(owner);
        if (!children)
            cache.set(owner, children = new Map());
        let child = children.get(key);
        if (!child) {
            // A widget whose `style` is a new object on every render would fill the cache
            if (children.size >= 500)
                children.clear();
            const node = makeNode();
            child = makePart(engine, node, engine.computeStyle(node, parent?.computed));
            children.set(key, child);
        }
        return child;
    }

    function makePart(engine: StyleComputer, node: StyledNode, computed: ComputedStyle): P {
        const styled: P = head.makePart({
            node, computed,
            part(name, states, own) {
                const classNames = own && getClassNames(own);
                const ownKey = own ? JSON.stringify([classNames, own.style && getStyleId(own.style)]) : '';
                return getChild(engine, styled, `:${name} ${states?.join(' ') ?? ''} ${ownKey}`, () => ({
                    part: name, classes: splitClasses(classNames), states: new Set(states), style: own?.style,
                    parent: node,
                }));
            },
            provide(children) {
                return <NodeContext.Provider value={styled}>{children}</NodeContext.Provider>;
            },
        });
        return styled;
    }
}

/** Gets the position states of child number `index` among `count` children: `first-child`,
 *  `last-child`, and `only-child` (which comes with both of the others). */
export function getPositionStates(index: number, count: number): string[] {
    return count === 1 ? ['first-child', 'last-child', 'only-child']
        : index === 0 ? ['first-child'] : index === count - 1 ? ['last-child'] : [];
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

/** Lists `children` with the children of fragments in place of the fragments, keeping the
 *  keys of elements unique. */
function flattenFragments(children: ReactNode, keyPrefix = ''): ReactNode[] {
    return Children.toArray(children).flatMap(child =>
        !isValidElement<{ children?: ReactNode }>(child) ? [child]
            : child.type === Fragment ? flattenFragments(child.props.children, keyPrefix + child.key + '/')
            : [keyPrefix ? cloneElement(child, { key: keyPrefix + child.key }) : child]);
}

function splitClasses(classNames: string | undefined): string[] | undefined {
    return classNames?.split(/\s+/).filter(Boolean);
}

const styleIds = new WeakMap<StyleProperties, number>();
let nextStyleId = 0;

function getStyleId(style: StyleProperties): number {
    let id = styleIds.get(style);
    if (id === undefined)
        styleIds.set(style, id = ++nextStyleId);
    return id;
}
