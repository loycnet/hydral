import {
    addHeadingClass, getButtonStyle, reactive, type FullButtonProps, type FullDivProps, type FullFlexProps,
    type FullHeadingProps, type FullHtmlProps, type FullSpanProps,
} from '@loyc/hydral/react';
import { useMemo, useState, type Ref } from 'react';
import { Pressable, Text, View, type HostInstance } from 'react-native';

import { useWidgetStyle } from './styling.js';
import { claimTap, isTouchInProgress, makeClickEvent, mergeProps, useWidgetEvents } from './events.js';

/** A push button, colored by its `color` set (see `getButtonStyle`), with the states `pressed`,
 *  `primary` and `disabled`. Bare text among its children goes in a <Text> with the button's text
 *  style. */
export const Button = reactive(function Button(p: FullButtonProps) {
    const [pressed, pressEvents] = usePressed();
    const root = useWidgetStyle('Button', { ...p, style: getButtonStyle(p) },
                                getStates({ pressed, primary: p.primary, disabled: p.disabled }));
    // A touch's click comes along its path, which lets handlers stop it or capture it; onPress
    // also serves screen readers and keyboards, whose activations come without a touch
    const events = useWidgetEvents(p);
    return (
        // React Native reads `focusable`, but react-native-web only `tabIndex`.
        // React only stores the element in its ref, which may be a ref to a supertype (Measurable)
        <Pressable {...mergeProps(p.nativePressable, events, pressEvents)}
                   {...p.focusable === false && { focusable: false, tabIndex: -1 }}
                   ref={(p.ref ?? p.nativePressable?.ref) as Ref<HostInstance>} nativeID={p.id} role="button"
                   style={root.view} disabled={p.disabled} aria-disabled={p.disabled}
                   onPress={claimTap(e => {
                       if (!isTouchInProgress())
                           p.onClick?.(makeClickEvent(e));
                   })}>
            {root.provideToView(p.children)}
        </Pressable>
    );
});

/** Arranges its children in a row. */
export const FlexRow = reactive(function FlexRow(p: FullFlexProps) {
    return renderFlex('FlexRow', p);
});

/** A container whose inline children flow in paragraphs, as in an HTML `<div>` (`display: block`). */
export const Div = reactive(function Div(p: FullDivProps) {
    return renderFlex('Div', p);
});

/** Arranges its children in a column. */
export const FlexCol = reactive(function FlexCol(p: FullFlexProps) {
    return renderFlex('FlexCol', p);
});

/** A run of text, as a <Text>. */
export const Span = reactive(function Span(p: FullSpanProps) {
    return renderText('Span', p);
});

/** The heading of a section, as a <Text> with the role `heading`. React Native tells screen readers
 *  that it is a heading, but not its level. */
export const Heading = reactive(function Heading(p: FullHeadingProps) {
    return renderText('Heading', addHeadingClass({ role: 'heading', ...p }));
});

/** The escape hatch to HTML, which React Native cannot render: renders the `fallback` instead of
 *  the children. */
export function Html(p: FullHtmlProps) {
    return p.fallback;
}

/** Tracks whether a Pressable is pressed, for the `pressed` state. */
export function usePressed() {
    const [pressed, setPressed] = useState(false);
    return [pressed, { onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) }] as const;
}

/** Lists the names of the states that are true, e.g. `['pressed']` for `{ pressed: true }`. */
export function getStates(states: Record<string, boolean | undefined>): string[] {
    return Object.keys(states).filter(name => states[name]);
}

// Called unconditionally by Span and Heading, so it may use hooks
function renderText(type: string, p: FullSpanProps) {
    const root = useWidgetStyle(type, p);
    const events = useWidgetEvents(p);
    return <Text {...root.lines} {...mergeProps(p.nativeText, events)} nativeID={p.id} style={root.text}>
        {root.provideToText(p.children)}
    </Text>;
}

// Called unconditionally by FlexRow and FlexCol, so it may use hooks
function renderFlex(type: string, p: FullFlexProps) {
    const style = useMemo(() => p.gap === undefined ? p.style : { ...p.style, gap: p.gap }, [p.style, p.gap]);
    const root = useWidgetStyle(type, { ...p, style });
    const events = useWidgetEvents(p);
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}>
            {root.provideToView(p.children)}
        </View>
    );
}

/** Tracks whether a Pressable has the focus (from a hardware keyboard), for the `focus` state. */
export function useFocused() {
    const [focused, setFocused] = useState(false);
    return [focused, { onFocus: () => setFocused(true), onBlur: () => setFocused(false) }] as const;
}
