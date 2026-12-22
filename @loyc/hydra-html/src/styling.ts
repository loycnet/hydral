import {
    compileNodeStyle, compileStyleSheets, type LayeredStyleSheet, type StyleProperties, type StyleSheet,
} from '@loyc/hydra/css';
import {
    getClassNames, pickAccessibilityProps, pickWidgetEvents, type WidgetAccessibilityProps, type WidgetEvents,
    type WidgetProps,
} from '@loyc/hydra/react';
import type { CSSProperties, MouseEventHandler } from 'react';

import { focusAddedControlsInPreactOnce } from './autoFocus.js';
import { defaultSheet } from './defaults.js';
import { handleLongPressesOnce } from './longPress.js';

export { mergeProps } from '@loyc/hydra/react';

// How the HTML head styles its widgets. The head's default style sheet and the app's themes are
// compiled to CSS (see `compileStyleSheets`) and put in a <style> element the first time a widget
// renders. A widget's own flat CSS properties become an inline style (unless overridden by a
// nested rule on the node itself); nested rules and `extends` are compiled into a generated class.

/** What `useWidgetStyle` gives a widget's root element: its class, style and state, and the user's
 *  event handlers and accessibility props. */
export interface RootProps extends Omit<WidgetEvents, ContextMenuName>, ContextMenuHandlers, WidgetAccessibilityProps {
    className: string;
    style?: CSSProperties;
    'data-state'?: string;
}

const themes: LayeredStyleSheet[] = [];
const nodeClasses = new Map<string, { className: string; extraClasses: string }>();
let nextThemeId = 0, nextNodeClassId = 0;
let sheetElement: HTMLStyleElement | undefined, nodeStyleElement: HTMLStyleElement | undefined;
/** The start of the names of `getNodeClasses`, which differs in each copy of this module on a page
 *  (but not on a server, so pages that render several copies there can get mismatched classes). */
let nodeClassPrefix = 'h_';

/** Adds a theme: a style sheet whose rules beat the head's defaults (and earlier themes)
 *  regardless of specificity. Returns a function that removes the theme. */
export function installTheme(sheet: StyleSheet): () => void {
    const layered = { layer: `hydra-theme-${++nextThemeId}`, sheet };
    themes.push(layered);
    updateSheetElement();
    return () => {
        const index = themes.indexOf(layered);
        if (index >= 0) {
            themes.splice(index, 1);
            updateSheetElement();
        }
    };
}

/** Computes the class, style and `data-state` of a widget's root: `h-<type>` (and `h-<other>` for
 *  each other type in `types`), the classes from its `style`, then its `className` and `class`.
 *  Adds the event handlers in `p` except `ownEvents`, which the widget calls itself, such as a
 *  Draggable's `onClick`, and the accessibility props in `p` (`role`, `title`, `aria-*`). */
export function useWidgetStyle(types: string | readonly string[], p: WidgetProps, states?: readonly string[],
    ownEvents?: readonly (keyof WidgetEvents)[]): RootProps {
    installSheetsOnce();
    handleLongPressesOnce();
    focusAddedControlsInPreactOnce();
    const typeClasses = typeof types === 'string' ? 'h-' + types : types.map(type => 'h-' + type).join(' ');
    let style: CSSProperties | undefined, styleClasses = '';
    if (p.style) {
        const split = splitNodeStyle(p.style);
        style = split.inline;
        if (split.nested) {
            const compiled = getNodeClasses(split.nested);
            styleClasses = joinClasses(compiled.className, compiled.extraClasses);
        }
    }
    return {
        ...addPointerFields(pickWidgetEvents(p, ownEvents) ?? {}),
        ...pickAccessibilityProps(p),
        className: joinClasses(typeClasses, styleClasses, getClassNames(p)),
        style,
        'data-state': states?.length ? states.join(' ') : undefined,
    };
}

type ContextMenuName = 'onContextMenu' | 'onContextMenuCapture';
type ContextMenuHandlers = { [K in ContextMenuName]?: MouseEventHandler };

/** Gives a widget's or shape's context menu handlers the pointer fields React's mouse event
 *  lacks: `pointerId`, `isPrimary` and `pointerType` ('touch' for a long press; see longPress.ts). */
export function addPointerFields<T extends Pick<WidgetEvents, ContextMenuName>>(events: T)
    : Omit<T, ContextMenuName> & ContextMenuHandlers {
    const { onContextMenu, onContextMenuCapture, ...rest } = events;
    return {
        ...rest,
        ...onContextMenu && { onContextMenu: wrap(onContextMenu) },
        ...onContextMenuCapture && { onContextMenuCapture: wrap(onContextMenuCapture) },
    };

    function wrap(handler: NonNullable<WidgetEvents['onContextMenu']>): MouseEventHandler {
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

/** Separates flat CSS properties that can go directly on the element's inline `style` from nested
 *  rules, `extends`, and flat properties that a nested self-rule (such as `&:hover`) may
 *  override. */
function splitNodeStyle(style: StyleProperties): { inline?: CSSProperties; nested?: StyleProperties } {
    const rawEntries = Object.entries(style);
    const entries = rawEntries.filter(([, value]) => value !== undefined);
    const hasNested = entries.some(([key, value]) =>
        key === 'extends' || (typeof value === 'object' && value !== null));
    if (!hasNested) {
        return entries.length === rawEntries.length ? { inline: style as CSSProperties }
            : entries.length ? { inline: Object.fromEntries(entries) as CSSProperties } : {};
    }
    const selfProps = new Set<string>();
    collectSelfRuleProps(style, false, selfProps);
    const selfFamilies = new Set<string>();
    for (const prop of selfProps) {
        if (!prop.startsWith('--'))
            selfFamilies.add(getPropertyFamily(prop));
    }
    const inline: Record<string, unknown> = {}, nested: Record<string, unknown> = {};
    let hasInline = false;
    for (const [key, value] of entries) {
        const isNested = key === 'extends' || (typeof value === 'object' && value !== null);
        const conflicts = !isNested && (selfProps.has(key) || selfProps.has('all')
            || (!key.startsWith('--') && selfFamilies.has(getPropertyFamily(key))));
        if (isNested || conflicts) {
            nested[key] = value;
        } else {
            inline[key] = value;
            hasInline = true;
        }
    }
    return { inline: hasInline ? inline as CSSProperties : undefined, nested: nested as StyleProperties };
}

function collectSelfRuleProps(obj: object, inSelfRule: boolean, out: Set<string>): void {
    for (const [key, value] of Object.entries(obj)) {
        if (key === 'extends' && Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === 'object' && item !== null)
                    collectSelfRuleProps(item, inSelfRule, out);
            }
        } else if (typeof value === 'object' && value !== null) {
            if (targetsSelf(key))
                collectSelfRuleProps(value, true, out);
        } else if (inSelfRule) {
            out.add(key);
        }
    }
}

/** True if any comma-separated selector targets this node (its last compound contains `&`). */
function targetsSelf(selectorKey: string): boolean {
    return selectorKey.replace(/\([^)]*\)/g, '').split(',').some(part => {
        const compounds = part.trim().split(/[\s>]+/);
        return compounds[compounds.length - 1].includes('&');
    });
}

const familyPrefixes = ['background', 'border', 'margin', 'padding', 'font', 'flex', 'outline', 'overflow',
                        'textDecoration', 'grid', 'place', 'animation', 'transition', 'inset'];
const specialFamilies: Record<string, string> = {
    top: 'inset', right: 'inset', bottom: 'inset', left: 'inset',
    gap: 'gap', rowGap: 'gap', columnGap: 'gap',
};

function getPropertyFamily(prop: string): string {
    if (prop in specialFamilies)
        return specialFamilies[prop];
    for (const prefix of familyPrefixes) {
        if (prop === prefix || (prop.startsWith(prefix) && prop[prefix.length] >= 'A' && prop[prefix.length] <= 'Z'))
            return prefix;
    }
    return prop;
}

/** Compiles a node style into a class, once per distinct style. */
function getNodeClasses(style: StyleProperties): { className: string; extraClasses: string } {
    const key = JSON.stringify(style);
    let classes = nodeClasses.get(key);
    if (!classes) {
        if (!nodeStyleElement && typeof document !== 'undefined') {
            const copies = document.querySelectorAll('style#hydra-node-styles').length;
            nodeClassPrefix = `h${copies || ''}_`;
            nodeStyleElement = createStyleElement('hydra-node-styles');
        }
        const provisional = nodeClassPrefix + (nextNodeClassId + 1).toString(36);
        const compiled = compileNodeStyle(style, provisional, { onWarning: warn });
        let className = '';
        if (compiled.css) {
            nextNodeClassId++;
            className = provisional;
        }
        classes = { className, extraClasses: compiled.classNames.join(' ') };
        nodeClasses.set(key, classes);
        if (compiled.css)
            nodeStyleElement?.appendChild(document.createTextNode(compiled.css));
    }
    return classes;
}

function installSheetsOnce(): void {
    if (!sheetElement && typeof document !== 'undefined')
        updateSheetElement();
}

function updateSheetElement(): void {
    if (typeof document !== 'undefined') {
        sheetElement ??= createStyleElement('hydra-sheets');
        sheetElement.textContent = compileStyleSheets([{ layer: 'hydra-head', sheet: defaultSheet }, ...themes],
                                                      { onWarning: warn })
            // Edge's own reveal button would bypass `alwaysHide` and duplicate Hydra's button.
            // Pseudo-elements are outside the shared style language.
            + '\n.h-TextBox input::-ms-reveal, .h-MuiTextBox input::-ms-reveal { display: none; }';
    }
}

function createStyleElement(id: string): HTMLStyleElement {
    const element = document.createElement('style');
    element.id = id;
    document.head.appendChild(element);
    return element;
}

function warn(message: string): void {
    console.warn(`@loyc/hydra-html: ${message}`);
}
