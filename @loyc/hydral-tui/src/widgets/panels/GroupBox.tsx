import type { StyleProperties } from '@loyc/hydral/css';
import {
    type ElementKeyEvent, type ExpanderProps, type FlexProps, type GroupBoxProps, reactive, type SeparatorProps,
    useHeldStateIfNotHolder,
} from '@loyc/hydral/react';
import { getNodeText, pickAccessibilityProps } from '@loyc/hydral/impl';
import { useMemo, useRef } from 'react';

import { Box, Text } from '../../host/components.js';
import type { HostNode } from '../../host/nodes.js';
import { getStates, pickEvents, useFocused, useWidgetStyle } from '../css/styling.js';

/** A space that is not trimmed from the end of a line. */
const nbsp = String.fromCharCode(0xa0);

/** A frame around its children, which form a column, with its title (part `title`) in the top
 *  border, as a Field puts its label there: `┌─ Title ───┐`. The title is a Text positioned over
 *  the border, with a space on each side. */
export const GroupBox = reactive(function GroupBox(p: GroupBoxProps) {
    const root = useWidgetStyle('GroupBox', { ...p, style: useGapStyle(p) });
    const title = root.part('title');
    return (
        <Box role="group" aria-label={getNodeText(p.title) || undefined}
             {...pickAccessibilityProps({ ...p, title: undefined })} id={p.id} style={root.style}
             {...pickEvents(p)}>
            {p.title !== undefined && <Text style={title.style}>{nbsp}{title.provideToText(p.title)}{nbsp}</Text>}
            {root.provideToBox(p.children)}
        </Box>
    );
});

/** A header (part `header`, a button in the Tab order, holding the parts `icon`, ▸ or ▾, and
 *  `title`) that shows or hides the children, which form a column in the part `content`. Enter,
 *  Space or a click toggles it. The root has the state `open` while the children are shown; they
 *  are not rendered otherwise. The header has the state `focus`. */
export const Expander = reactive(function Expander(p: ExpanderProps) {
    const open = useHeldStateIfNotHolder(p.open ?? false);
    const isOpen = open.get();
    const [focused, focusEvents] = useFocused();
    const headerRef = useRef<HostNode>(null);
    const root = useWidgetStyle('Expander', { ...p, style: useGapStyle(p, '& > content') },
                                isOpen ? ['open'] : undefined);
    const header = root.part('header', getStates({ focus: focused })), content = root.part('content');
    return (
        <Box {...pickAccessibilityProps({ ...p, title: undefined })} id={p.id} style={root.style}
             {...pickEvents(p)}>
            <Box ref={headerRef} role="button" aria-expanded={isOpen} tabIndex={0} style={header.style} {...focusEvents}
                 onClick={() => open.set(!isOpen)}
                 onKeyDown={(e: ElementKeyEvent) => {
                     if ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.altKey) {
                         e.preventDefault();
                         headerRef.current?.click();
                     }
                 }}>
                <Text style={header.part('icon').style} aria-hidden>{isOpen ? '▾' : '▸'}</Text>
                <Text style={header.part('title').style}>{header.provideToText(p.title)}</Text>
            </Box>
            {isOpen && <Box style={content.style}>{content.provideToBox(p.children)}</Box>}
        </Box>
    );
});

/** A line across a column, or down a row, between widgets: a box 1px thick (`flex: '0 0 1px'`) with
 *  a background, which gets a row (or column) of its own and is drawn as ─ (or │). */
export const Separator = reactive(function Separator(p: SeparatorProps) {
    const root = useWidgetStyle('Separator', p);
    return <Box role="separator" {...pickAccessibilityProps(p)} id={p.id} style={root.style} {...pickEvents(p)}/>;
});

/** Adds `gap` to a widget's own style, for the root or, as a nested rule, for the part that
 *  `selector` names. The result stays the same object while `style` and `gap` do, so that the
 *  root keeps its cached style. */
function useGapStyle(p: Pick<FlexProps, 'style' | 'gap'>, selector?: '& > content'): StyleProperties | undefined {
    return useMemo(() => p.gap === undefined ? p.style
        : selector ? { ...p.style, [selector]: { ...p.style?.[selector], gap: p.gap } } : { ...p.style, gap: p.gap },
    [p.style, p.gap, selector]);
}
