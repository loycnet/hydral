import {
    getProgress, mergeProps, mergeRefs, pickAccessibilityProps, pickWidgetEvents, reactive, type FullImageProps,
    type FullLinkProps, type FullProgressBarProps, type WidgetKeyEvent,
} from '@loyc/hydra/react';
import { useRef, useState } from 'react';

import { Box, Text } from '../host/components.js';
import type { HostNode } from '../host/nodes.js';
import { getStates, useFocused, useHovered, usePressed, useWidgetStyle } from './styling.js';

/** A bar that fills as a task progresses: a Box with the role `progressbar` (see `getProgress`)
 *  holding a row of the part `fill`, as wide as the part of the task done: full blocks (█), then a
 *  block of the eighths of a cell left (▏▎▍▌▋▊▉). */
export const ProgressBar = reactive(function ProgressBar(p: FullProgressBarProps) {
    const root = useWidgetStyle('ProgressBar', p);
    const progress = getProgress(p);
    const node = useRef<HostNode>(null);
    const [width, setWidth] = useState(0);
    const own = {
        onLayout() {
            setWidth(node.current?.getContentBox().width ?? 0);
        },
    };
    return (
        <Box {...mergeProps(p.tuiBox, { ...pickWidgetEvents(p) }, own)} {...pickAccessibilityProps(p)}
             {...progress.attributes} ref={mergeRefs(node, p.tuiBox?.ref)} id={p.id} style={root.style}>
            <Text style={root.part('fill').style}>{drawBar(progress.fraction, width)}</Text>
        </Box>
    );
});

/** A picture, which a terminal cannot show: a Box with the role `img` that shows the `alt` text in
 *  brackets, as the part `alt` (or nothing, without one), on one line cut off at the Box's
 *  width. */
export const Image = reactive(function Image(p: FullImageProps) {
    const root = useWidgetStyle('Image', p);
    return (
        <Box {...mergeProps(p.tuiBox, { ...pickWidgetEvents(p) })} {...pickAccessibilityProps(p)} role="img"
             aria-label={p['aria-label'] ?? p.alt} id={p.id} style={root.style}>
            {p.alt && <Text style={root.part('alt').style}>[{p.alt}]</Text>}
        </Box>
    );
});

/** A link: a Text that is a hyperlink to `href` (OSC 8), which terminals that support it open on a
 *  click while mouse reporting is off (F12). The head cannot open a URL itself, since it may run on
 *  another machine, so a click or Enter only runs `onClick`. It takes the focus, and has the states
 *  `focus`, `hover` and `pressed`; `newTab` does nothing. */
export const Link = reactive(function Link(p: FullLinkProps) {
    const [pressed, pressEvents] = usePressed();
    const [hovered, hoverEvents] = useHovered();
    const [focused, focusEvents] = useFocused();
    const node = useRef<HostNode>(null);
    const root = useWidgetStyle('Link', p, getStates({ pressed, hover: hovered, focus: focused }));
    const own = {
        ...pressEvents, ...hoverEvents, ...focusEvents,
        onKeyDown: (e: WidgetKeyEvent) => {
            if (e.key === 'Enter' && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                node.current?.click();
            }
        },
    };
    return (
        <Text {...mergeProps(p.tuiText, { ...pickWidgetEvents(p) }, own)} {...pickAccessibilityProps(p)}
              ref={mergeRefs(node, p.tuiText?.ref)} id={p.id} role="link" href={p.href} tabIndex={0}
              style={root.style}>
            {root.provideToText(p.children)}
        </Text>
    );
});

/** Draws `fraction` of a bar `width` cells wide, to the nearest eighth of a cell. */
function drawBar(fraction: number, width: number): string {
    const eighths = Math.round(fraction * width * 8);
    return '█'.repeat(Math.floor(eighths / 8)) + (eighths % 8 ? partialBlocks[eighths % 8 - 1] : '');
}

/** Blocks one to seven eighths of a cell wide. */
const partialBlocks = '▏▎▍▌▋▊▉';
