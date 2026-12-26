import type { StyleProperties } from '@loyc/hydral/css';
import {
    type ExpanderProps, type FlexProps, type GroupBoxProps, reactive, type SeparatorProps, useHeldStateIfNotHolder,
} from '@loyc/hydral/react';
import { getNodeText } from '@loyc/hydral/impl';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getStates, usePressed } from './Button.js';
import { useWidgetStyle } from '../css/styling.js';
import { claimTap, mergeProps, useWidgetEvents } from '../hooks/events.js';

/** A frame around its children, which form a column, with its title (part `title`) in the top
 *  border. React Native has no `<legend>`, so the title is positioned absolutely over the border,
 *  and its background (`--h-background`) hides the border behind it. */
export const GroupBox = reactive(function GroupBox(p: GroupBoxProps) {
    const root = useWidgetStyle('GroupBox', { ...p, style: useGapStyle(p) });
    const title = root.part('title');
    const events = useWidgetEvents(p);
    return (
        <View role="group" aria-label={getNodeText(p.title) || undefined} {...mergeProps(p.nativeView, events)}
              nativeID={p.id} style={root.view}>
            {p.title !== undefined && <Text style={title.text} {...title.lines}>{title.provideToText(p.title)}</Text>}
            {root.provideToView(p.children)}
        </View>
    );
});

/** A header (part `header`, a Pressable holding the parts `icon` and `title`) that shows or hides
 *  the children, which form a column in the part `content`. The root has the state `open` while
 *  the children are shown; they are not rendered otherwise. */
export const Expander = reactive(function Expander(p: ExpanderProps) {
    const open = useHeldStateIfNotHolder(p.open ?? false);
    const isOpen = open.get();
    const [pressed, pressEvents] = usePressed();
    const root = useWidgetStyle('Expander', { ...p, style: useGapStyle(p, '& > content') },
                                isOpen ? ['open'] : undefined);
    const header = root.part('header', getStates({ pressed })), icon = header.part('icon');
    const title = header.part('title'), content = root.part('content');
    const events = useWidgetEvents(p);
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}>
            <Pressable {...pressEvents} role="button" aria-label={getNodeText(p.title) || undefined}
                       aria-expanded={isOpen} style={header.view} onPress={claimTap(() => open.set(!isOpen))}>
                <View style={icon.view} aria-hidden><Text style={icon.font}>›</Text></View>
                <Text style={title.text} {...title.lines}>{title.provideToText(p.title)}</Text>
            </Pressable>
            {isOpen && <View style={content.view}>{content.provideToView(p.children)}</View>}
        </View>
    );
});

/** A line across a column, or down a row, between widgets. */
export const Separator = reactive(function Separator(p: SeparatorProps) {
    const root = useWidgetStyle('Separator', p);
    const events = useWidgetEvents(p);
    return <View role="separator" {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}/>;
});

/** Adds `gap` to a widget's own style, for the root or, as a nested rule, for the part that
 *  `selector` names. The result stays the same object while `style` and `gap` do, so that the
 *  root keeps its cached style. */
function useGapStyle(p: Pick<FlexProps, 'style' | 'gap'>, selector?: '& > content'): StyleProperties | undefined {
    return useMemo(() => p.gap === undefined ? p.style
        : selector ? { ...p.style, [selector]: { ...p.style?.[selector], gap: p.gap } } : { ...p.style, gap: p.gap },
    [p.style, p.gap, selector]);
}
