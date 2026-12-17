import type { ComputedLonghands, PropertyName } from './properties.js';

/** A value in a style object: CSS text such as `'1px solid red'`, or a number, which means pixels
 *  in properties that take lengths (`width: 10`) and a plain number elsewhere (`opacity: 0.5`). */
export type StyleValue = string | number;

/** Properties that a head supports beyond the built-in ones. A head adds them by augmenting this
 *  interface, and passes them to the engine in `StyleEngineOptions.extraProperties`:
 *
 *      declare module '@holders/core/css' {
 *          interface ExtraStyleProps { transition?: string }
 *      }
 */
export interface ExtraStyleProps {}

/** A flat style object: properties with React-style camelCase names, plus custom properties such
 *  as `--accent`, which inherit and can be read with `var(--accent)`. `StyleProperties` adds
 *  nested rules and `extends`. */
export type StyleProps = { [P in PropertyName]?: StyleValue } & ExtraStyleProps
    & { [custom: `--${string}`]: StyleValue | undefined };

/** A CSS-like style object: properties plus nested rules. A nested rule's key is a selector that
 *  contains `&`, which stands for the enclosing rule's selector: `'&:hover'` applies when the node
 *  is hovered, and `'& icon'` applies to its `icon` parts. Commas separate selectors, as in CSS.
 *  (At run time, a key without `&` whose value is an object means a descendant, as in Sass, but
 *  TypeScript requires `&` so that it can reject misspelled property names.) */
export type StyleProperties = StyleProps & {
    /** Rules to include. A string names a class (`'.button'`) or a type (`'TextBox'`); every rule
     *  for that name then applies to whatever this rule is for, as with Sass's `@extend`. This only
     *  works in a rule whose selector is a single class or type, or at the top of a node's own
     *  style. An object is a mixin: its properties and nested rules come before this rule's own. */
    extends?: ReadonlyArray<string | StyleProperties>;
    [nested: `${string}&${string}`]: StyleProperties | undefined;
};

/** Rules keyed by selector, e.g. `{ 'TextBox:hover': { color: 'red' } }`. A selector consists of
 *  types (`TextBox`), parts (`icon`), classes (`.big`), states (`:hover`, `:not(:disabled)`) and
 *  `*`, joined by spaces (descendant) or `>` (child). */
export type StyleSheet = { readonly [selector: string]: StyleProperties };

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
    readonly style?: StyleProperties;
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
