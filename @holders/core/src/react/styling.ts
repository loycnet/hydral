import type { StyleSheet } from '../css/types.js';
import type { WidgetProps } from './contracts.js';

/** Gets a widget's classes: its `className` and its `class`, joined. */
export function getClassNames(p: WidgetProps): string | undefined {
    return p.className && p.class ? p.className + ' ' + p.class : p.className || p.class;
}

/** Rules that every head puts in its default style sheet, so that `m.Span`s with the class of an
 *  HTML text element (`<m.Span class="b">`) look like that element does in a browser. */
export const spanTagSheet: StyleSheet = {
    'Span.b, Span.strong': { fontWeight: 'bold' },
    'Span.i, Span.em': { fontStyle: 'italic' },
    'Span.u': { textDecorationLine: 'underline' },
    'Span.s': { textDecorationLine: 'line-through' },
    'Span.code': { fontFamily: 'monospace' },
    'Span.small': { fontSize: '0.875em' },
    'Span.mark': { backgroundColor: '#ffff00', color: 'black' },
};
