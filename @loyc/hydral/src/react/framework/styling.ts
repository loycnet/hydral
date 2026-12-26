import type { StyleProperties, StyleSheet } from '../../css/types.js';
import type { ElementAccessibilityProps, ElementProps, HeadingProps } from '../contracts/contracts.js';

/** Gets an element's classes: its `className` and its `class`, joined. */
export function getClassNames(p: Pick<ElementProps, 'className' | 'class'>): string | undefined {
    return p.className && p.class ? p.className + ' ' + p.class : p.className || p.class;
}

/** Gets the `ElementAccessibilityProps` among an element's props (`role`, `title` and the
 *  `aria-*` props) that are not undefined, so that spreading them on an element keeps the
 *  element's own values of the others. */
export function pickAccessibilityProps(p: object): ElementAccessibilityProps {
    const picked: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(p)) {
        if (value !== undefined && (name === 'role' || name === 'title' || name.startsWith('aria-')))
            picked[name] = value;
    }
    return picked;
}

/** Separates a widget's accessibility props from its other props, for a widget whose root holds the
 *  element that they describe, as a TabStrip holds its `tablist`. */
export function splitAccessibilityProps<P extends object>(p: P): [ElementAccessibilityProps, P] {
    const picked = pickAccessibilityProps(p), rest = { ...p };
    for (const name of Object.keys(picked))
        Reflect.deleteProperty(rest, name);
    return [picked, rest];
}

const bold = { fontWeight: 'bold' } as const, italic = { fontStyle: 'italic' } as const;
/** How the HTML text elements that an `m.Span` can stand for look in a browser, by tag. */
const spanTagStyles = {
    b: bold, strong: bold, i: italic, em: italic,
    u: { textDecorationLine: 'underline' },
    s: { textDecorationLine: 'line-through' },
    code: { fontFamily: 'monospace' },
    small: { fontSize: '0.875em' },
    mark: { backgroundColor: '#ffff00', color: 'black' },
} satisfies Record<string, StyleProperties>;

/** An HTML text element that an `m.Span` can stand for (see `spanTagSheet`). */
export type SpanTag = keyof typeof spanTagStyles;
/** The HTML text elements that an `m.Span` can stand for. */
export const SpanTags = Object.keys(spanTagStyles) as readonly SpanTag[];

/** Rules that every head puts in its default style sheet, so that `m.Span`s with the class of an
 *  HTML text element (`<m.Span class="b">`) look like that element does in a browser. */
export const spanTagSheet: StyleSheet = Object.fromEntries(
    Object.entries(spanTagStyles).map(([tag, style]) => ['Span.' + tag, style]));

/** Gets the first class of an `m.Span` that names an HTML text element (see `spanTagSheet`),
 *  checking `className` before `class`. Heads that render to the DOM use that element, so
 *  `<m.Span class="b">` renders as `<b>`. */
export function getSpanTag(p: Pick<ElementProps, 'className' | 'class'>): SpanTag | undefined {
    return getClassNames(p)?.split(/\s+/).find(isSpanTag);
}

/** Rules that every head puts in its default style sheet, so that an `m.Heading`, which has the
 *  class `h<level>`, looks like the HTML element `<h<level>>` does in a browser: bold, with the
 *  browser's font size and vertical margins (in `em` of the heading's own font size). */
export const headingSheet: StyleSheet = {
    Heading: bold,
    ...Object.fromEntries([[2, 0.67], [1.5, 0.83], [1.17, 1], [1, 1.33], [0.83, 1.67], [0.67, 2.33]]
        .map(([size, margin], i) => [`Heading.h${i + 1}`, { fontSize: `${size}em`, margin: `${margin}em 0` }])),
};

/** Rules that every head puts in its default style sheet for `c.Div`s that stand for HTML block
 *  elements under `@loyc/hydral/jsx`: one with the class `p` has the vertical margins of HTML's
 *  `<p>` (which, unlike a browser's, add up between paragraphs in heads without margin
 *  collapsing), and one with the class `th` is bold, as a table's header cell. */
export const blockTagSheet: StyleSheet = { 'Div.p': { margin: '1em 0' }, 'Div.th': { fontWeight: 'bold' } };

/** Gets an `m.Heading`'s props with its classes in `className`: `h<level>`, then its own
 *  `className` and `class`. */
export function addHeadingClass<P extends HeadingProps>(p: P)
    : Omit<P, 'className' | 'class'> & Pick<HeadingProps, 'className' | 'class'> {
    return { ...p, className: getClassNames({ className: 'h' + p.level, class: getClassNames(p) }), class: undefined };
}

function isSpanTag(name: string): name is SpanTag {
    return Object.prototype.hasOwnProperty.call(spanTagStyles, name);
}
