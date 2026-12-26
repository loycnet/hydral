import type { StyleProperties } from './types.js';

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

const extendingStyles = new Map<string, WeakMap<StyleProperties, StyleProperties>>();

const noStyle: StyleProperties = {};
