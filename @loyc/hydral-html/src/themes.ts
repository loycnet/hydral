import {
    compileNodeStyle, compileStyleSheets, extendCss, getDefaultStyles, watchStyleAdditions, type LayeredStyleSheet,
    type StyleProperties, type StyleSheet,
} from '@loyc/hydral/css';
import type { Head } from '@loyc/hydral/react';

import {
    isNested, joinClasses, nestedStylesOrder, setHeadCssAdapter, setNestedStyleCompiler, setStyle, themesOrder,
    type NestedStyle,
} from './styling.js';

// Themes and nested styles, which are compiled to CSS (see `compileStyleSheets`) in the browser.

/** What the head's own types extend, so that rules for a TextBox apply to a ComboBox too. */
export const headExtends: StyleSheet = {
    ComboBox: { extends: ['TextBox'] },
    ToggleButtons: { extends: ['SegmentedControl'] },
    CheckBoxGroup: { extends: ['RadioGroup'] },
};
const themes: LayeredStyleSheet[] = [];
let nextThemeId = 0;

/** Adds a theme: a style sheet whose rules beat the default styles (and earlier themes)
 *  regardless of specificity. Returns a function that removes the theme. */
export function installTheme(sheet: StyleSheet): () => void {
    const layered = { layer: `hydral-theme-${++nextThemeId}`, sheet };
    themes.push(layered);
    updateStyles();
    return () => {
        const index = themes.indexOf(layered);
        if (index >= 0) {
            themes.splice(index, 1);
            updateStyles();
        }
    };
}

/** Lets apps use themes, nested styles, and the default styles of libraries (`addDefaultStyles`).
 *  `htmlHead` includes it; an app that gives `initUi` its own choice of widgets adds it if it needs
 *  it: `initUi({ heads: [widgets, htmlStyles] })`. */
export const htmlStyles = {
    m: { installTheme },
    setUp() {
        setNestedStyleCompiler(compileNestedStyle);
        watchStyleAdditions(updateStyles);
    },
} satisfies Head;

function updateStyles(): void {
    const layers = [
        { layer: 'hydral-head', sheet: headExtends },
        ...getDefaultStyles().map((sheet, i) => ({ layer: `hydral-library-${i + 1}`, sheet })),
        ...themes,
    ];
    // The head's CSS already has the classes of `headExtends`
    setHeadCssAdapter(css => extendCss(css, layers.slice(1).map(({ sheet }) => sheet)));
    setStyle(themesOrder, compileStyleSheets(layers, { onWarning: warn }));
}

const nestedClasses = new Map<string, string>();
let nestedCss = '';

/** Separates flat CSS properties that can go directly on the element's inline `style` from nested
 *  rules, `extends`, and flat properties that a nested self-rule (such as `&:hover`) may
 *  override, which go in a class. */
function compileNestedStyle(style: StyleProperties): NestedStyle {
    const selfProps = new Set<string>();
    collectSelfRuleProps(style, false, selfProps);
    const selfFamilies = new Set<string>();
    for (const prop of selfProps) {
        if (!prop.startsWith('--'))
            selfFamilies.add(getPropertyFamily(prop));
    }
    const inline: Record<string, unknown> = {}, nested: Record<string, unknown> = {};
    let hasInline = false;
    for (const [key, value] of Object.entries(style)) {
        const conflicts = selfProps.has(key) || selfProps.has('all')
            || (!key.startsWith('--') && selfFamilies.has(getPropertyFamily(key)));
        if (isNested([key, value]) || conflicts) {
            nested[key] = value;
        } else if (value !== undefined) {
            inline[key] = value;
            hasInline = true;
        }
    }
    return {
        inline: hasInline ? inline as StyleProperties : undefined, classes: getClasses(nested as StyleProperties),
    };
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

/** Gets the classes of a style, and puts their CSS on the page the first time. The name of a class is
 *  a hash of its style, so that a server and a browser, or two copies of this module on a page,
 *  agree on it. */
function getClasses(style: StyleProperties): string {
    const key = JSON.stringify(style);
    let classes = nestedClasses.get(key);
    if (classes === undefined) {
        const className = 'h_' + hash(key);
        const { css, classNames } = compileNodeStyle(style, className, { onWarning: warn });
        nestedClasses.set(key, classes = joinClasses(css && className, ...classNames));
        if (css)
            setStyle(nestedStylesOrder, nestedCss += css);
    }
    return classes;
}

/** Gets a hash of 64 bits, in base 36. */
function hash(text: string): string {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        a = Math.imul(a ^ code, 0x9e3779b1);
        b = Math.imul(b ^ code, 0x5f356495);
    }
    return [a ^ b >>> 16, b ^ a >>> 13].map(n => (n >>> 0).toString(36)).join('');
}

function warn(message: string): void {
    console.warn(`@loyc/hydral-html: ${message}`);
}
