import { formatIfColor } from '@loyc/hydral';
import type { StyleProperties } from '@loyc/hydral/css';
import type { ElementAccessibilityProps, ElementEventProps, ElementProps } from '@loyc/hydral/react';
import { getClassNames, pickAccessibilityProps, pickElementEvents } from '@loyc/hydral/impl';
import type { CSSProperties, MouseEventHandler } from 'react';

import { focusAddedControlsInPreactOnce } from '../basics/autoFocus.js';
import { handleLongPressesOnce } from '../basics/longPress.js';

export { mergeProps } from '@loyc/hydral/impl';

// How the HTML head styles its widgets. Its style sheet (defaults.ts) is compiled to CSS in advance
// (css.ts), in chunks that go in <style> elements when a widget that needs them renders. A widget's
// own flat CSS properties become an inline style. Themes and nested styles need a compiler, which
// is in themes.ts so that apps without them can leave it out of their bundles.

/** What `useWidgetStyle` gives a widget's root element: its class, style and state, and the user's
 *  event handlers and accessibility props. */
export interface RootProps
    extends Omit<ElementEventProps, ContextMenuName>, ContextMenuHandlers, ElementAccessibilityProps {
    className: string;
    style?: CSSProperties;
    'data-state'?: string;
}

/** A chunk of the head's CSS (see css.ts), and its place among the others. */
export type HeadCss = readonly [order: number, css: string];
const installed = new Set<HeadCss>();
let adaptHeadCss = (css: string) => css;

/** Puts chunks of the head's CSS on the page, unless they are there. A widget calls this whenever it
 *  renders. */
export function installCss(...chunks: readonly HeadCss[]): void {
    for (const chunk of chunks) {
        if (!installed.has(chunk)) {
            installed.add(chunk);
            setHeadStyle(chunk);
        }
    }
}

/** Sets a function that changes the head's CSS before it goes on the page. */
export function setHeadCssAdapter(adapt: (css: string) => string): void {
    adaptHeadCss = adapt;
    installed.forEach(setHeadStyle);
}

function setHeadStyle([order, css]: HeadCss): void {
    setStyle(order, `@layer hydral-head{${adaptHeadCss(css)}}`);
}

/** The places after the head's CSS. */
export const themesOrder = 1000, nestedStylesOrder = 1001;
/** The <style> elements by place. */
const styleElements: HTMLStyleElement[] = [];

/** Sets the CSS at a place on the page. All of the head's CSS goes through this function, which does
 *  nothing on a server; to render styles there, it could collect them. */
export function setStyle(order: number, css: string): void {
    if (typeof document !== 'undefined') {
        let element = styleElements[order];
        if (!element) {
            element = document.createElement('style');
            const next = styleElements.find((other, i) => other && i > order);
            if (next)
                next.before(element);
            else
                document.head.append(element);
            styleElements[order] = element;
        }
        element.textContent = css;
    }
}

/** What becomes of a widget's `style` that has nested rules or `extends`. */
export interface NestedStyle {
    /** The properties to set on the element. */
    inline?: StyleProperties;
    /** Classes with the rest of the style. */
    classes: string;
}
let compileNestedStyle = (style: StyleProperties): NestedStyle => {
    throw new Error('A style with nested rules or `extends` needs `htmlStyles`, as in '
                    + '`initUi({ heads: [widgets, htmlStyles] })`: ' + JSON.stringify(style));
};

/** Sets the function that compiles nested styles, which `htmlStyles` does. */
export function setNestedStyleCompiler(compile: typeof compileNestedStyle): void {
    compileNestedStyle = compile;
}

/** Computes the class, style and `data-state` of a widget's root: `h-<type>` (and `h-<other>` for
 *  each other type in `types`), the classes from its `style`, then its `className` and `class`.
 *  Adds the event handlers in `p` except `ownEvents`, which the widget calls itself, such as a
 *  Draggable's `onClick`, and the accessibility props in `p` (`role`, `title`, `aria-*`). */
export function useWidgetStyle(types: string | readonly string[], p: ElementProps, states?: readonly string[],
    ownEvents?: readonly (keyof ElementEventProps)[]): RootProps {
    handleLongPressesOnce();
    focusAddedControlsInPreactOnce();
    const typeClasses = typeof types === 'string' ? 'h-' + types : types.map(type => 'h-' + type).join(' ');
    const { inline, classes }: NestedStyle = p.style && Object.entries(p.style).some(isNested)
        ? compileNestedStyle(p.style) : { inline: p.style, classes: '' };
    return {
        ...addPointerFields(pickElementEvents(p, ownEvents) ?? {}),
        ...pickAccessibilityProps(p),
        className: joinClasses(typeClasses, classes, getClassNames(p)),
        style: inline && toInlineStyle(inline),
        'data-state': states?.length ? states.join(' ') : undefined,
    };
}

/** Converts flat properties for React, which would take a color's number for pixels. */
function toInlineStyle(style: StyleProperties): CSSProperties {
    return Object.fromEntries(Object.entries(style).map(([name, value]) => [name, formatIfColor(name, value)]));
}

type ContextMenuName = 'onContextMenu' | 'onContextMenuCapture';
type ContextMenuHandlers = { [K in ContextMenuName]?: MouseEventHandler };

/** Gives a widget's or shape's context menu handlers the pointer fields React's mouse event
 *  lacks: `pointerId`, `isPrimary` and `pointerType` ('touch' for a long press; see longPress.ts). */
export function addPointerFields<T extends Pick<ElementEventProps, ContextMenuName>>(events: T)
    : Omit<T, ContextMenuName> & ContextMenuHandlers {
    const { onContextMenu, onContextMenuCapture, ...rest } = events;
    return {
        ...rest,
        ...onContextMenu && { onContextMenu: wrap(onContextMenu) },
        ...onContextMenuCapture && { onContextMenuCapture: wrap(onContextMenuCapture) },
    };

    function wrap(handler: NonNullable<ElementEventProps['onContextMenu']>): MouseEventHandler {
        return e => {
            const native: Partial<PointerEvent> = e.nativeEvent;
            handler(defineFields(e, {
                pointerId: native.pointerId ?? 1, pointerType: native.pointerType || 'mouse',
                isPrimary: native.isPrimary ?? true,
            }));
        };
    }
}

/** Sets fields of an event. In Preact, it is the browser's own, whose fields cannot be assigned. */
function defineFields<E extends object, F extends object>(event: E, fields: F): E & F {
    for (const [name, value] of Object.entries(fields)) {
        if (Reflect.get(event, name) !== value)
            Object.defineProperty(event, name, { value, configurable: true, enumerable: true });
    }
    return event as E & F;
}

/** Joins class names, skipping empty ones. */
export function joinClasses(...names: Array<string | false | null | undefined>): string {
    return names.filter(Boolean).join(' ');
}

/** The class of a part, such as `h-label` for the part `label`. */
export function partClass(part: string): string {
    return 'h-' + part;
}

/** Whether an entry of a style is not a flat CSS property. */
export function isNested([key, value]: [string, unknown]): boolean {
    return value !== undefined && (key === 'extends' || typeof value === 'object' && value !== null);
}
