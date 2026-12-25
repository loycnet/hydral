import type { StyleSheet } from './types.js';

let defaultStyles: readonly StyleSheet[] = [];
const watchers = new Set<() => void>();
let warningTimer: ReturnType<typeof setTimeout> | undefined;

/** Adds the default styles of a library's own widgets, which every head applies. Their rules beat
 *  the head's (and those of libraries that were added earlier) regardless of specificity, and the
 *  app's themes (`m.installTheme`) beat theirs, whichever were added first. (But neither can change
 *  what MUI's own CSS sets, since it is in no cascade layer.) Adding the same object again does
 *  nothing. Call it in the module of the widget. In the HTML head, an app that uses
 *  partial heads or picks its widgets also needs `Styles` (`htmlStyles`), which compiles them.
 *  @example
 *      addDefaultStyles({ '.acme-gauge': { padding: 4, '&:hover': { opacity: 0.9 } } }); */
export function addDefaultStyles(sheet: StyleSheet): void {
    if (!defaultStyles.includes(sheet)) {
        defaultStyles = [...defaultStyles, sheet];
        notifyStyleWatchers();
        if (!watchers.size && !warningTimer && 'document' in globalThis)
            warningTimer = setTimeout(warnOfUnusedStyles, 3000); // by when most apps have called initUi
    }
}

/** Gets the style sheets given to `addDefaultStyles`, for a head to put between its own default
 *  styles and the themes. */
export function getDefaultStyles(): readonly StyleSheet[] {
    return defaultStyles;
}

/** Calls `onChange` when `addDefaultStyles`, `addStyleRewrites` or `addStyleProperties` changes how
 *  nodes are styled, and now if there are default styles. For heads. */
export function watchStyleAdditions(onChange: () => void): void {
    clearTimeout(warningTimer);
    watchers.add(onChange);
    if (defaultStyles.length)
        onChange();
}

export function notifyStyleWatchers(): void {
    watchers.forEach(onChange => onChange());
}

function warnOfUnusedStyles() {
    console.warn('A library called addDefaultStyles, but no head applies its styles so far. If the app has called '
                 + 'initUi with partial heads or its choice of widgets, add `Styles`, as in '
                 + '`initUi({ heads: [Button, Styles] })`');
}
