import {
    addHeadingClass, getButtonStyle, getIconAccessibility, mergeProps, mergeRefs, pickAccessibilityProps, reactive,
    type FullButtonProps, type FullDivProps, type FullFlexProps, type FullHeadingProps, type FullHtmlProps,
    type FullIconProps, type FullSpanProps, type WidgetKeyEvent, type WidgetPointerEvent,
} from '@loyc/hydral/react';
import { useMemo, useRef, type Ref } from 'react';

import { Box, Text } from '../host/components.js';
import type { HostNode } from '../host/nodes.js';
import { useTuiSession } from '../host/session.js';
import { getStates, pickEvents, useFocused, useHovered, usePressed, useWidgetStyle } from './styling.js';

/** A push button, colored by its `color` set (see `getButtonStyle`), with the states `pressed`,
 *  `hover`, `focus`, `primary`, `disabled` and `unfocusable` (if `focusable` is false). Enter and
 *  Space click it, as in a browser. If it is not `focusable`, a press leaves the focus where it is. */
export const Button = reactive(function Button(p: FullButtonProps) {
    const [pressed, pressEvents] = usePressed();
    const [hovered, hoverEvents] = useHovered();
    const [focused, focusEvents] = useFocused();
    const node = useRef<HostNode>(null);
    const root = useWidgetStyle('Button', { ...p, style: getButtonStyle(p) },
                                getStates({ pressed, hover: hovered, focus: focused, primary: p.primary,
                                            disabled: p.disabled, unfocusable: p.focusable === false }));
    const isFocusable = !p.disabled && p.focusable !== false;
    const own = {
        ...pressEvents, ...hoverEvents, ...focusEvents,
        onPointerDown: (e: WidgetPointerEvent) => {
            pressEvents.onPointerDown(e);
            if (p.focusable === false)
                e.preventDefault(); // keeps the focus where it is
        },
        onKeyDown: (e: WidgetKeyEvent) => {
            if ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                node.current?.click();
            }
        },
    };
    const events = pickEvents(p);
    // React only stores the element in its ref, which may be a ref to a supertype (Measurable)
    return (
        <Box {...mergeProps(p.tuiBox, { ...events, onClick: p.disabled ? undefined : events?.onClick }, own)}
             {...pickAccessibilityProps(p)} ref={mergeRefs(node, (p.ref ?? p.tuiBox?.ref) as Ref<HostNode>)}
             id={p.id} role="button" aria-disabled={p.disabled} tabIndex={isFocusable ? 0 : undefined}
             autoFocus={p.autoFocus} style={root.style}>
            {root.provideToBox(p.children)}
        </Box>
    );
});

/** Arranges its children in a row. */
export const FlexRow = reactive(function FlexRow(p: FullFlexProps) {
    return renderFlex('FlexRow', p);
});

/** Arranges its children in a column. */
export const FlexCol = reactive(function FlexCol(p: FullFlexProps) {
    return renderFlex('FlexCol', p);
});

/** A container whose inline children flow in paragraphs, as in an HTML `<div>` (`display: block`). */
export const Div = reactive(function Div(p: FullDivProps) {
    return renderFlex('Div', p);
});

/** A run of text, as a Text (a span, inside other text). */
export const Span = reactive(function Span(p: FullSpanProps) {
    return renderText('Span', p);
});

/** The heading of a section, as a Text with the role `heading` and the class `h<level>`. */
export const Heading = reactive(function Heading(p: FullHeadingProps) {
    return renderText('Heading', addHeadingClass({ role: 'heading', 'aria-level': p.level, ...p }));
});

/** An icon, which a terminal cannot draw: a Text with its `terminalEmoji` where the terminal shows
 *  emoji (`TuiOptions.emoji`), otherwise its `terminalText`. As in other heads, it is hidden from
 *  screen readers unless it has an `aria-label`. It ignores `size`. */
export function Icon({ icon, size: _, ...p }: FullIconProps) {
    const { emoji } = useTuiSession();
    const text = emoji && icon.terminalEmoji || icon.terminalText;
    return renderText('Icon', { ...p, ...getIconAccessibility(p), children: text });
}

/** The escape hatch to HTML, which a terminal cannot render: renders the `fallback`. */
export function Html(p: FullHtmlProps) {
    return p.fallback;
}

// Called unconditionally by Span, Heading and Icon, so it may use hooks
function renderText(type: string, p: FullSpanProps) {
    const root = useWidgetStyle(type, p);
    return <Text {...mergeProps(p.tuiText, { ...pickEvents(p) })} {...pickAccessibilityProps(p)} id={p.id}
                 style={root.style}>
        {root.provideToText(p.children)}
    </Text>;
}

// Called unconditionally by FlexRow, FlexCol and Div, so it may use hooks
function renderFlex(type: string, p: FullFlexProps) {
    const style = useMemo(() => p.gap === undefined ? p.style : { ...p.style, gap: p.gap }, [p.style, p.gap]);
    const root = useWidgetStyle(type, { ...p, style });
    return (
        <Box {...mergeProps(p.tuiBox, { ...pickEvents(p) })} {...pickAccessibilityProps(p)} id={p.id}
             style={root.style}>
            {root.provideToBox(p.children)}
        </Box>
    );
}

