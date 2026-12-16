import type { ComputedLonghands, PropertyName } from './properties.js';

/** A value in a style object: CSS text such as `'1px solid red'`, or a number, which means pixels
 *  in properties that take lengths (`width: 10`) and a plain number elsewhere (`opacity: 0.5`). */
export type StyleValue = string | number;

/** Properties of a style object that the engine understands, with React-style camelCase names, plus
 *  custom properties such as `--accent`, which inherit and can be read with `var(--accent)`. */
export type StyleProperties = { [P in PropertyName]?: StyleValue }
    & { [custom: `--${string}`]: StyleValue | undefined };

/** A CSS-like style object. A key whose value is an object is a nested rule: `'&:hover'` applies
 *  to the node or rule containing it when it is hovered, and a key without `&`, such as `'icon'`,
 *  applies to descendants, as in Sass. Commas separate selectors, as in CSS. */
export type StyleRules = StyleProperties & {
    /** Rules to include. A string names a class (`'.button'`) or a type (`'TextBox'`); every rule
     *  for that name then applies to whatever this rule is for, as with Sass's `@extend`. This only
     *  works in a rule whose selector is a single class or type, or at the top of a node's own
     *  style. An object is a mixin: its properties and nested rules come before this rule's own. */
    extends?: ReadonlyArray<string | StyleRules>;
    [selectorOrProperty: string]: StyleValue | StyleRules | ReadonlyArray<string | StyleRules> | undefined;
};

/** Rules keyed by selector, e.g. `{ 'TextBox:hover': { color: 'red' } }`. A selector consists of
 *  types (`TextBox`), parts (`icon`), classes (`.big`), states (`:hover`, `:not(:disabled)`) and
 *  `*`, joined by spaces (descendant) or `>` (child). */
export type StyleSheet = { readonly [selector: string]: StyleRules };

/** Something a style applies to, as a head sees it: a widget, or a part of one. */
export interface StyledNode {
    /** Widget or primitive type, e.g. `'TextBox'`. Types start with a capital letter. */
    readonly type?: string;
    /** Name of this node within the widget that contains it, e.g. `'adornment'`. Parts start
     *  with a lowercase letter. */
    readonly part?: string;
    /** Class names, without dots. */
    readonly classes?: readonly string[];
    /** States such as `'hover'`, `'focus'`, `'disabled'` or `'invalid'`. */
    readonly states?: ReadonlySet<string>;
    /** This node's own style. It overrides all style sheets, and `&` in its nested rules means
     *  this node. */
    readonly style?: StyleRules;
    readonly parent?: StyledNode;
}

/** A color whose red, green and blue range from 0 to 255 and whose alpha ranges from 0 to 1. */
export interface Rgba {
    readonly r: number;
    readonly g: number;
    readonly b: number;
    readonly a: number;
}

/** A computed length: pixels, or a percentage of a size that layout determines. */
export type Length = number | `${number}%`;

/** A renderer-ready property value: a number, text (including percentages) or a color. */
export type ComputedValue = number | string | Rgba;

/** Computed values of all supported properties, plus custom properties (as text) and any other
 *  properties that were set (as text, with `var()` resolved). */
export type ComputedStyle = ComputedLonghands & { readonly [property: string]: ComputedValue | undefined };

export interface StyleEngineOptions {
    /** Receives each problem found in style sheets and styles, such as an invalid value. Each
     *  distinct message is reported once. */
    onWarning?(message: string): void;
    /** Size of the viewport in pixels, for `vw`, `vh`, `dvw` and `dvh`. The default is 0 x 0. */
    viewport?: { width: number; height: number };
    /** Properties that the head supports beyond the built-in ones. Their values pass through as
     *  text. Undeclared unknown properties pass through too, but are reported as warnings. */
    extraProperties?: { readonly [property: string]: { readonly inherited: boolean } };
}
