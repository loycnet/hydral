import type { StyleProperties, StyleSheet, StyleValue } from './types.js';

/** A rule of a style sheet or style object, after its nested rules and mixins have been moved out. */
export interface FlatRule {
    /** Selectors in which `&` was replaced by the selectors of the enclosing rule. In a node's own
     *  style, `&` means the node and stays. */
    readonly selectors: readonly string[];
    /** Properties and their values, in source order. */
    readonly declarations: Array<readonly [property: string, value: StyleValue]>;
    /** Classes and types named in `extends`. */
    readonly extendsNames: readonly string[];
}

/** Flattens a style sheet into a list of rules in source order. A mixin's rules come before the rule
 *  that includes it, and nested rules come after the rule that contains them. */
export function flattenStyleSheet(sheet: StyleSheet, onWarning: (message: string) => void): FlatRule[] {
    const rules: FlatRule[] = [];
    for (const [key, style] of Object.entries(sheet)) {
        const selectors = splitSelectorList(key);
        if (selectors.some(selector => selector.includes('&')))
            onWarning('"&" means nothing at the top level of a style sheet, so this rule is ignored: '
                + JSON.stringify(key));
        else if (typeof style !== 'object' || style === null)
            onWarning(`A style sheet entry must be a style object, so this rule is ignored: ${JSON.stringify(key)}`);
        else
            flattenInto(style, selectors, rules, onWarning);
    }
    return rules;
}

/** Flattens a node's own style. Its top-level properties get the selector `&`. */
export function flattenNodeStyle(style: StyleProperties, onWarning: (message: string) => void): FlatRule[] {
    const rules: FlatRule[] = [];
    flattenInto(style, ['&'], rules, onWarning);
    return rules;
}

function flattenInto(style: StyleProperties, selectors: readonly string[], output: FlatRule[],
                     onWarning: (message: string) => void): void {
    const extendsNames: string[] = [];
    for (const base of style.extends ?? []) {
        if (typeof base === 'string')
            extendsNames.push(base);
        else
            flattenInto(base, selectors, output, onWarning);
    }
    const rule: FlatRule = { selectors, declarations: [], extendsNames };
    output.push(rule);
    for (const [key, value] of Object.entries(style)) {
        if (key !== 'extends' && value !== undefined) {
            if (typeof value === 'string' || typeof value === 'number')
                rule.declarations.push([key, value]);
            else if (isStyleProperties(value))
                flattenInto(value, nestSelectors(selectors, key), output, onWarning);
            else
                onWarning(`Only "extends" can hold a list, so ${JSON.stringify(key)} is ignored`);
        }
    }
}

/** Combines enclosing selectors with a nested key: `&` in the key stands for an enclosing selector,
 *  and a key without `&` means a descendant of it. */
function nestSelectors(parents: readonly string[], key: string): string[] {
    return splitSelectorList(key).flatMap(child => {
        const [first, ...suffixes] = child.split('&');
        return child === '' ? [''] : suffixes.length
            ? suffixes.reduce((prefixes, suffix) => prefixes.flatMap(prefix =>
                parents.map(parent => prefix + parent + suffix)), [first])
            : parents.map(parent => `${parent} ${child}`);
    });
}

function splitSelectorList(key: string): string[] {
    return key.split(',').map(selector => selector.trim());
}

function isStyleProperties(value: StyleProperties | ReadonlyArray<string | StyleProperties>): value is StyleProperties {
    return !Array.isArray(value);
}
