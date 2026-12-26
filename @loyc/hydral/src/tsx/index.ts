import {
    createElement as createReactElement, Fragment as ReactFragment, type JSX as ReactJSX, type Key, type ReactElement,
    type ReactNode,
} from 'react';
import type { JSXSource } from 'react/jsx-dev-runtime';

import type { StyleProperties } from '../css/types.js';
import type {
    DivProps, HeadingLevel, HeadingProps, ImageProps, LinkProps, ProgressBarProps, SpanProps,
} from '../react/contracts/contracts.js';
import type { GridProps, GridRowProps } from '../react/contracts/layoutContracts.js';
import { ElementEventNames } from '../react/all-purpose/events.js';
import { c, isHtmlHead, m } from '../react/framework/registry.js';
import { SpanTags, type SpanTag } from '../react/framework/styling.js';

export { replaceElementCreation } from './global.js';

// HTML-like JSX, an optional feature: files compiled with `"jsxImportSource": "@loyc/hydral/jsx"`
// (or the comment `/** @jsxImportSource @loyc/hydral/jsx */`) can write `<b>`, `<div>`, `<br/>`
// and a few other lowercase tags, which become widgets of the registries (see `IntrinsicElements`
// below and docs/design/widgets.md), so that head-neutral code written like HTML renders in
// every head. Only the JSX of those files changes: elements that libraries or
// `React.createElement` make with lowercase tags still reach the head as they are.

/** A JSX runtime: the functions that compiled JSX calls, such as the exports of `react/jsx-runtime`
 *  (`jsx`, `jsxs`, `Fragment`) or of `react/jsx-dev-runtime` (`jsxDEV`, `Fragment`). `Element`
 *  is the underlying runtime's result, which need not be a React element. */
export interface JsxRuntime<Element = ReactElement> {
    // Methods, whose parameters TypeScript checks bivariantly, so that runtimes whose `type` is
    // React's ElementType, which only allows the tags of React's JSX, fit.
    /** Makes an element with zero or one child (in `props.children`). */
    jsx?(type: JsxType, props: JsxProps, key?: Key): Element;
    /** Makes an element whose children are an array written in the source. */
    jsxs?(type: JsxType, props: JsxProps, key?: Key): Element;
    /** The development builds' `jsx`, which also gets where the element is in the source. */
    jsxDEV?(type: JsxType, props: JsxProps, key: Key | undefined, isStaticChildren: boolean, source?: JSXSource,
            self?: unknown): Element;
    /** The type of `<>...</>`. */
    Fragment: JsxType;
}
/** The exports of a runtime like `react/jsx-runtime`, which production builds of JSX call. */
export interface JsxProductionRuntime<Element = ReactElement> extends JsxRuntime<Element> {
    jsx: JsxFunc<Element>;
    jsxs: JsxFunc<Element>;
}
/** The exports of a runtime like `react/jsx-dev-runtime`, which development builds of JSX call. */
export interface JsxDevelopmentRuntime<Element = ReactElement> extends JsxRuntime<Element> {
    jsxDEV: JsxDevFunc<Element>;
}

/** The type of an element: a tag or a component. */
export type JsxType = ReactJSX.ElementType;
/** The mutable props object that compiled JSX supplies for one element. */
export type JsxProps = Record<string, unknown>;
/** Makes an element through a production JSX runtime. */
export type JsxFunc<Element = ReactElement> = NonNullable<JsxRuntime<Element>['jsx']>;
/** Makes an element through a development JSX runtime, including its source location. */
export type JsxDevFunc<Element = ReactElement> = NonNullable<JsxRuntime<Element>['jsxDEV']>;
/** A function like `React.createElement`. */
export type CreateElementFunc<Element = ReactElement>
    = (type: JsxType, props?: JsxProps | null, ...children: ReactNode[]) => Element;

/** Controls development-time validation in `convertJsxTagsToWidgets`. */
export interface JsxConversionOptions {
    /** Whether `jsxDEV` warns in the console if a converted tag has a prop that its widget lacks
     *  (default: true). */
    checkProps?: boolean;
}

/** Wraps a JSX runtime, whose functions must accept React components, so that its JSX can use the
 *  lowercase tags of `JSX.IntrinsicElements`: they become widgets, such as `m.Span` for `<b>`,
 *  before `underlying` makes the elements. Other types reach `underlying` unchanged. It wraps
 *  the functions that `underlying` has; only `jsxDEV`, which development builds call, checks that
 *  the props of a converted tag are props of its widget, and warns in the console, once
 *  per tag and prop, if not (unless `options.checkProps` is false).
 *
 *  `@loyc/hydral/jsx/jsx-runtime` and `jsx-dev-runtime` wrap React's runtimes. An app whose JSX
 *  goes to another runtime, such as Emotion's, can make its own folder for `jsxImportSource`:
 *
 *      // jsx-runtime.ts
 *      import * as emotion from '@emotion/react/jsx-runtime';
 *      export const { jsx, jsxs, Fragment } = convertJsxTagsToWidgets(emotion);
 *      export type { JSX } from '@loyc/hydral/jsx';
 *
 *  likewise `jsx-dev-runtime.ts` with `jsxDEV`, and an `index.ts` with `createElement` for the
 *  compiler's key-after-spread fallback, which `convertCreateElementTags` can make from the
 *  underlying runtime's (the `createElement` exported here uses React's).
 *
 *  Like React's `jsx()`, the functions take ownership of `props`, which they may change: compiled
 *  JSX makes a new object for each element. */
export function convertJsxTagsToWidgets<Element>(underlying: JsxProductionRuntime<Element>,
                                                 options?: JsxConversionOptions): JsxProductionRuntime<Element>;
export function convertJsxTagsToWidgets<Element>(underlying: JsxDevelopmentRuntime<Element>,
                                                 options?: JsxConversionOptions): JsxDevelopmentRuntime<Element>;
export function convertJsxTagsToWidgets<Element>(underlying: JsxRuntime<Element>, options?: JsxConversionOptions)
    : JsxRuntime<Element>;
export function convertJsxTagsToWidgets<Element>(underlying: JsxRuntime<Element>,
                                                 { checkProps = true }: JsxConversionOptions = {})
    : JsxRuntime<Element> {
    const { jsx, jsxs, jsxDEV, Fragment } = underlying;
    const warned = new Set<string>();
    return {
        Fragment,
        ...jsx && { jsx: convertTagsFor(jsx) },
        ...jsxs && { jsxs: convertTagsFor(jsxs) },
        ...jsxDEV && {
            jsxDEV: (type, props, key, isStaticChildren, source, self) => jsxDEV(
                typeof type === 'string' ? convertTag(type, props, checkProps) : type,
                props, key, isStaticChildren, source, self),
        } satisfies Partial<JsxRuntime<Element>>,
    };

    // This is the hot path: a component costs one typeof check and one call.
    function convertTagsFor(create: JsxFunc<Element>): JsxFunc<Element> {
        return (type, props, key) => create(typeof type === 'string' ? convertTag(type, props) : type, props, key);
    }
    function convertTag(tag: string, props: JsxProps, checkProps?: boolean): JsxType {
        const convert = conversions.get(tag);
        if (!convert)
            return tag;
        if (checkProps && !customTags.has(tag))
            warnIfNotWidgetProps(tag, props, warned);
        return convert(props, Fragment);
    }
}

/** Wraps a function like `React.createElement` so that it converts the tags that
 *  `convertJsxTagsToWidgets` converts, without changing the props object it is given. `fragment`
 *  is the type of `<>...</>` (React's `Fragment` by default). */
export function convertCreateElementTags<Element>(create: CreateElementFunc<Element>,
                                                  fragment: JsxType = ReactFragment): CreateElementFunc<Element> {
    return (type, props, ...children) => {
        if (typeof type === 'string') {
            const convert = conversions.get(type);
            if (convert) {
                props = { ...props };
                type = convert(props, fragment);
            }
        }
        return create(type, props, ...children);
    };
}

/** Converts more HTML tags, or more props of the tags that `@loyc/hydral/jsx` converts already, such
 *  as those that a third-party component uses. It affects every runtime that converts tags, in every
 *  head, and elements made from then on, so call it before the app renders. If a tag is added again,
 *  the new conversion gets the previous one as `convert`. Development builds do not check
 *  the props of these tags. To use a new tag in TypeScript code compiled with `@loyc/hydral/jsx`,
 *  also add it to `JSX.IntrinsicElements`.
 *  @example
 *      addTagConversions({
 *          button: props => {
 *              delete props.type;
 *              return m.Button;
 *          },
 *          div: (props, convert) => {
 *              if (props.hidden)
 *                  props.style = { ...props.style, display: 'none' };
 *              delete props.hidden;
 *              return convert();
 *          },
 *      });
 *
 *      declare module '@loyc/hydral/jsx' {
 *          namespace JSX {
 *              interface IntrinsicElements { button: KeyedProps<ButtonProps & { type?: string }> }
 *          }
 *      } */
export function addTagConversions(added: { readonly [tag: string]: TagConversion }): void {
    for (const [tag, convertTag] of Object.entries(added)) {
        const previous = conversions.get(tag);
        conversions.set(tag, (props, fragment) =>
            convertTag(props, () => previous ? previous(props, fragment) : tag));
        customTags.add(tag);
    }
}

/** Changes the props of an element with a certain tag, in place, to those of the component that it
 *  returns, which replaces the tag. `convert` does to the same `props` what would happen without this
 *  conversion, and returns the component. A conversion runs
 *  whenever an element is created, so it cannot use hooks, but the component can. If the element was
 *  made by `createElement`, `props` lacks its children, so let the component handle those. */
export type TagConversion = (props: TagProps, convert: () => JsxType) => JsxType;

/** The props of an element whose tag is being converted. */
export type TagProps = JsxProps & { style?: StyleProperties; class?: string; className?: string };

/** The types of JSX in files compiled with `@loyc/hydral/jsx`: React's, except that the lowercase
 *  tags are only those that become widgets. */
export namespace JSX {
    export type ElementType = ReactJSX.ElementType;
    export interface Element extends ReactJSX.Element {}
    export interface ElementClass extends ReactJSX.ElementClass {}
    export interface ElementAttributesProperty extends ReactJSX.ElementAttributesProperty {}
    export interface ElementChildrenAttribute extends ReactJSX.ElementChildrenAttribute {}
    export type LibraryManagedAttributes<C, P> = ReactJSX.LibraryManagedAttributes<C, P>;
    export interface IntrinsicAttributes extends ReactJSX.IntrinsicAttributes {}
    export interface IntrinsicClassAttributes<T> extends ReactJSX.IntrinsicClassAttributes<T> {}
    /** `<span>` and HTML's text elements become `m.Span`s with the tag as a class (`<b class="x">`
     *  is `<m.Span class="b x">`); `<div>` becomes a `c.Div`, and `<p>` one with the class `p`;
     *  `<h1>`...`<h6>` become `m.Heading`s; `<br/>` becomes a line break (`"\n"`, or `<br>` in heads
     *  that render HTML). A `<table>` becomes a `c.Grid` (whose columns are `auto` unless it has
     *  `columns`), `<tr>` a `c.GridRow`, and `<td>` and `<th>` `c.Div`s, with the class `th` for
     *  `<th>` and `gridColumn: 'span N'` for `colSpan={N}`; `<thead>`, `<tbody>` and `<tfoot>`
     *  only group rows. A `c.Div` whose style has `display: 'flex'` is a row, as in CSS, unless
     *  the style says otherwise. `<a>` becomes an `m.Link`, `<img>` an `m.Image` and `<progress>` an
     *  `m.ProgressBar`, taking their widgets' props. Apps can add tags (see `addTagConversions`). */
    export interface IntrinsicElements
        extends Record<SpanTag | 'span', KeyedProps<SpanProps>>,
            Record<`h${HeadingLevel}`, KeyedProps<Omit<HeadingProps, 'level'>>> {
        div: KeyedProps<DivProps>;
        p: KeyedProps<DivProps>;
        br: KeyedProps<{ children?: never }>;
        table: KeyedProps<GridProps>;
        thead: KeyedProps<{ children?: ReactNode }>;
        tbody: KeyedProps<{ children?: ReactNode }>;
        tfoot: KeyedProps<{ children?: ReactNode }>;
        tr: KeyedProps<GridRowProps>;
        td: KeyedProps<CellProps>;
        th: KeyedProps<CellProps>;
        a: KeyedProps<LinkProps>;
        img: KeyedProps<ImageProps>;
        progress: KeyedProps<ProgressBarProps>;
    }
    /** Props of `<td>` and `<th>`: those of `c.Div`, and the number of columns that it spans. */
    export interface CellProps extends DivProps {
        colSpan?: number;
    }
}

/** The props of a tag in `JSX.IntrinsicElements`: adds React's `key`, which the runtime consumes before
 *  calling a widget. */
export type KeyedProps<P> = P & ReactJSX.IntrinsicAttributes;

/** Converts a tag's props, in place, to those of its widget, and returns the widget. `fragment` is
 *  the runtime's type of `<>...</>`. */
type Conversion = (props: JsxProps, fragment: JsxType) => JsxType;

/** The props of `WidgetProps`, and `children`, except the events and the `aria-*` props. */
const plainWidgetProps = new Set(['children', 'className', 'class', 'style', 'id', 'role', 'title']);
/** The props that tags take besides those of `plainWidgetProps`, the events and `aria-*`. */
const otherProps = new Map<string, readonly string[]>([
    ['table', ['columns']], ['td', ['colSpan']], ['th', ['colSpan']], ['a', ['href', 'newTab']],
    ['img', ['src', 'alt', 'fit']], ['progress', ['value', 'max']],
]);
/** Tags that only group the children of the tag around them, and take only children. */
const groupingTags = new Set(['thead', 'tbody', 'tfoot']);

const conversions = makeConversions();
/** Tags given to `addTagConversions`. */
const customTags = new Set<string>();

/** `React.createElement`, converting the tags that `convertJsxTagsToWidgets` converts. Compiled
 *  JSX calls it instead of `jsx` when a `key` follows a spread (`<b {...p} key="k"/>`). */
export const createElement: CreateElementFunc = convertCreateElementTags(createReactElement);

/** Makes the conversions of the tags of `JSX.IntrinsicElements`. They read the registries when
 *  called, as `initUi` may fill them after this runs. */
function makeConversions(): Map<string, Conversion> {
    const conversions = new Map<string, Conversion>([
        ['span', () => m.Span],
        ['div', convertBlock],
        ['p', props => {
            addClass(props, 'p');
            return convertBlock(props);
        }],
        ['br', (props, fragment) => {
            if (isHtmlHead())
                return 'br';
            props.children = '\n';
            return fragment;
        }],
        ['table', props => {
            props.rowsOnly = true;
            return c.Grid;
        }],
        ['tr', () => c.GridRow],
        ['a', () => m.Link],
        ['img', () => m.Image],
        ['progress', () => m.ProgressBar],
        ['td', props => convertCell(props)],
        ['th', props => {
            addClass(props, 'th');
            return convertCell(props);
        }],
    ]);
    for (const tag of groupingTags)
        conversions.set(tag, (_, fragment) => fragment);
    for (const tag of SpanTags) {
        conversions.set(tag, props => {
            addClass(props, tag);
            return m.Span;
        });
    }
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
        conversions.set('h' + level, props => {
            props.level = level;
            return m.Heading;
        });
    }
    return conversions;

    function convertCell(props: JsxProps) {
        if (props.colSpan !== undefined) {
            props.style = { ...(props.style as object | undefined), gridColumn: 'span ' + String(props.colSpan) };
            delete props.colSpan;
        }
        return convertBlock(props);
    }
    // In CSS, `display: flex` makes a row, but in the style language, boxes are columns by default
    function convertBlock(props: JsxProps) {
        const style = props.style as StyleProperties | undefined;
        if (style?.display === 'flex' && !style.flexDirection && !style.flexFlow)
            props.style = { ...style, flexDirection: 'row' };
        return c.Div;
    }
    function addClass(props: JsxProps, tag: string) {
        if (props.className)
            props.className = tag + ' ' + props.className;
        else
            props.class = props.class ? tag + ' ' + props.class : tag;
    }
}

/** Warns about each prop that the widget of a tag lacks, once per tag and prop (kept in `warned`). */
function warnIfNotWidgetProps(tag: string, props: JsxProps, warned: Set<string>) {
    for (const name in props) {
        const id = tag + ' ' + name;
        if (name !== 'key' && !isPropOfTag(tag, name) && !warned.has(id)) {
            warned.add(id);
            const reason = tag === 'br' ? 'takes no props' : groupingTags.has(tag) ? 'only groups rows'
                : 'is a widget, which takes the props of ElementProps (see JSX.IntrinsicElements)';
            console.warn(`<${tag}> has no prop '${name}': under @loyc/hydral/jsx, it ${reason}`);
        }
    }
}

function isPropOfTag(tag: string, name: string): boolean {
    return tag !== 'br' && (groupingTags.has(tag) ? name === 'children'
        : plainWidgetProps.has(name) || name.startsWith('aria-') || ElementEventNames.has(name)
          || !!otherProps.get(tag)?.includes(name));
}
