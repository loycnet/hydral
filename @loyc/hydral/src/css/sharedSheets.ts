import type { StyleProperties, StyleSheet } from './types.js';

// Rules that every head puts in its default style sheet, so that the same markup looks alike in all
// of them, and the HTML text elements that they know.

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

/** Reports whether a name identifies an HTML text element that `m.Span` can stand for. */
export function isSpanTag(name: string): name is SpanTag {
    return Object.prototype.hasOwnProperty.call(spanTagStyles, name);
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

/** Rules that the heads that draw icons with `Icon` put in their default style sheets: an icon is
 *  1.25em square, about a line of text, and the opacity of a two-tone icon's faint layer is
 *  `--h-icon-faint` (0.3 by default), which themes can set on any container. */
export const iconSheet: StyleSheet = {
    'Svg.icon': { width: '1.25em', height: '1.25em', flexShrink: 0 },
    'Svg.icon faint': { opacity: 'var(--h-icon-faint, 0.3)' },
};
