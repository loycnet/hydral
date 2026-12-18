import {
    getButtonStyle, reactive, type FullButtonProps, type FullFlexProps, type FullSpanProps,
} from '@holders/core/react';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useWidgetStyle } from './styling.js';

/** A push button, colored by its `color` set (see `getButtonStyle`), with the states `pressed`,
 *  `primary` and `disabled`. Bare text among its children goes in a <Text> with the button's text
 *  style. */
export const Button = reactive(function Button(p: FullButtonProps) {
    const [pressed, pressEvents] = usePressed();
    const root = useWidgetStyle('Button', { ...p, style: getButtonStyle(p) },
                                getStates({ pressed, primary: p.primary, disabled: p.disabled }));
    return (
        <Pressable {...p.nativePressable} {...pressEvents} nativeID={p.id} role="button" style={root.view}
                   disabled={p.disabled} aria-disabled={p.disabled} onPress={() => p.onClick?.()}>
            {root.provideToView(p.children)}
        </Pressable>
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

/** A run of text, as a <Text>. */
export const Span = reactive(function Span(p: FullSpanProps) {
    const root = useWidgetStyle('Span', p);
    return <Text {...root.lines} {...p.nativeText} nativeID={p.id} style={root.text}>
        {root.provideToText(p.children)}
    </Text>;
});

/** Tracks whether a Pressable is pressed, for the `pressed` state. */
export function usePressed() {
    const [pressed, setPressed] = useState(false);
    return [pressed, { onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) }] as const;
}

/** Lists the names of the states that are true, e.g. `['pressed']` for `{ pressed: true }`. */
export function getStates(states: Record<string, boolean | undefined>): string[] {
    return Object.keys(states).filter(name => states[name]);
}

// Called unconditionally by FlexRow and FlexCol, so it may use hooks
function renderFlex(type: string, p: FullFlexProps) {
    const style = useMemo(() => p.gap === undefined ? p.style : { ...p.style, gap: p.gap }, [p.style, p.gap]);
    const root = useWidgetStyle(type, { ...p, style });
    return (
        <View {...p.nativeView} nativeID={p.id} style={root.view}>
            {root.provideToView(p.children)}
        </View>
    );
}

/** Tracks whether a Pressable has the focus (from a hardware keyboard), for the `focus` state. */
export function useFocused() {
    const [focused, setFocused] = useState(false);
    return [focused, { onFocus: () => setFocused(true), onBlur: () => setFocused(false) }] as const;
}
