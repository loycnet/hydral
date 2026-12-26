import { useMemo } from 'react';

import { isSpanTag, type SpanTag } from '../../css/sharedSheets.js';
import type { StyleProperties } from '../../css/types.js';
import type { ElementAccessibilityProps, ElementProps, FlexProps, HeadingProps } from '../contracts/contracts.js';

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

/** Gets the first class of an `m.Span` that names an HTML text element (see `spanTagSheet`),
 *  checking `className` before `class`. Heads that render to the DOM use that element, so
 *  `<m.Span class="b">` renders as `<b>`. */
export function getSpanTag(p: Pick<ElementProps, 'className' | 'class'>): SpanTag | undefined {
    return getClassNames(p)?.split(/\s+/).find(isSpanTag);
}

/** Gets an `m.Heading`'s props with its classes in `className`: `h<level>`, then its own
 *  `className` and `class`. */
export function addHeadingClass<P extends HeadingProps>(p: P)
    : Omit<P, 'className' | 'class'> & Pick<HeadingProps, 'className' | 'class'> {
    return { ...p, className: getClassNames({ className: 'h' + p.level, class: getClassNames(p) }), class: undefined };
}

/** Adds `gap` to a widget's own style, for the root or, as a nested rule, for the part that
 *  `selector` names. The result stays the same object while `style` and `gap` do, so that the
 *  root keeps its cached style. */
export function useGapStyle(p: Pick<FlexProps, 'style' | 'gap'>, selector?: '& > content')
    : StyleProperties | undefined {
    return useMemo(() => p.gap === undefined ? p.style
        : selector ? { ...p.style, [selector]: { ...p.style?.[selector], gap: p.gap } } : { ...p.style, gap: p.gap },
    [p.style, p.gap, selector]);
}
