import {
    compileNodeStyle, compileStyleSheets, type LayeredStyleSheet, type StyleProperties, type StyleSheet,
} from '@holders/core/css';
import { getClassNames, type WidgetProps } from '@holders/core/react';
import type { CSSProperties } from 'react';

import { defaultSheet } from './defaults.js';

// How the HTML head styles its widgets. The head's default style sheet and the app's themes are
// compiled to CSS (see `compileStyleSheets`) and put in a <style> element the first time a widget
// renders. A widget's own `style` becomes an inline style if it is flat; if it has nested rules
// or `extends`, it is compiled into a generated class instead.

/** What `useWidgetStyle` gives a widget's root element. */
export interface RootProps {
    className: string;
    style?: CSSProperties;
    'data-state'?: string;
}

const themes: LayeredStyleSheet[] = [];
const nodeClasses = new Map<string, { className: string; extraClasses: string }>();
let nextThemeId = 0;
let sheetElement: HTMLStyleElement | undefined, nodeStyleElement: HTMLStyleElement | undefined;

/** Adds a theme: a style sheet whose rules beat the head's defaults (and earlier themes)
 *  regardless of specificity. Returns a function that removes the theme. */
export function installTheme(sheet: StyleSheet): () => void {
    const layered = { layer: `holders-theme-${++nextThemeId}`, sheet };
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
 *  each other type in `types`), the classes from its `style`, then its `className` and `class`. */
export function useWidgetStyle(types: string | readonly string[], p: WidgetProps, states?: readonly string[])
    : RootProps {
    installSheetsOnce();
    const typeClasses = typeof types === 'string' ? 'h-' + types : types.map(type => 'h-' + type).join(' ');
    let style: CSSProperties | undefined, styleClasses = '';
    if (p.style) {
        if (isFlat(p.style)) {
            // The style language uses React's property names and px convention, so React can apply it
            style = p.style as CSSProperties;
        } else {
            const compiled = getNodeClasses(p.style);
            styleClasses = compiled.className + compiled.extraClasses;
        }
    }
    return {
        className: joinClasses(typeClasses, styleClasses, getClassNames(p)),
        style,
        'data-state': states?.length ? states.join(' ') : undefined,
    };
}

/** Joins class names, skipping empty ones. */
export function joinClasses(...names: Array<string | false | null | undefined>): string {
    return names.filter(Boolean).join(' ');
}

/** The class of a part, such as `h-label` for the part `label`. */
export function partClass(part: string): string {
    return 'h-' + part;
}

function isFlat(style: object): boolean {
    return Object.values(style).every(value => typeof value !== 'object' || value === null);
}

/** Compiles a node style into a class, once per distinct style. */
function getNodeClasses(style: StyleProperties): { className: string; extraClasses: string } {
    const key = JSON.stringify(style);
    let classes = nodeClasses.get(key);
    if (!classes) {
        const className = 'h_' + hashText(key);
        const compiled = compileNodeStyle(style, className, { onWarning: warn });
        classes = { className, extraClasses: compiled.classNames.map(name => ' ' + name).join('') };
        nodeClasses.set(key, classes);
        if (typeof document !== 'undefined') {
            nodeStyleElement ??= createStyleElement('holders-node-styles');
            nodeStyleElement.appendChild(document.createTextNode(compiled.css));
        }
    }
    return classes;
}

function installSheetsOnce(): void {
    if (!sheetElement && typeof document !== 'undefined')
        updateSheetElement();
}

function updateSheetElement(): void {
    if (typeof document !== 'undefined') {
        sheetElement ??= createStyleElement('holders-sheets');
        sheetElement.textContent = compileStyleSheets([{ layer: 'holders-head', sheet: defaultSheet }, ...themes],
                                                      { onWarning: warn });
    }
}

function createStyleElement(id: string): HTMLStyleElement {
    const element = document.createElement('style');
    element.id = id;
    document.head.appendChild(element);
    return element;
}

function warn(message: string): void {
    console.warn(`@holders/html: ${message}`);
}

/** A short hash (FNV-1a) for naming generated classes. */
function hashText(text: string): string {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++)
        hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    return (hash >>> 0).toString(36);
}
