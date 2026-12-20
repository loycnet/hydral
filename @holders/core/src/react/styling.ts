import type { StyleSheet } from '../css/types.js';
import type { WidgetAccessibilityProps, WidgetProps } from './contracts.js';

/** Gets a widget's classes: its `className` and its `class`, joined. */
export function getClassNames(p: Pick<WidgetProps, 'className' | 'class'>): string | undefined {
    return p.className && p.class ? p.className + ' ' + p.class : p.className || p.class;
}

/** Gets the `WidgetAccessibilityProps` among a widget's props (`role`, `title` and the `aria-*`
 *  props) that are not undefined, so that spreading them on an element keeps the element's own
 *  values of the others. */
export function pickAccessibilityProps(p: object): WidgetAccessibilityProps {
    const picked: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(p)) {
        if (value !== undefined && (name === 'role' || name === 'title' || name.startsWith('aria-')))
            picked[name] = value;
    }
    return picked;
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
