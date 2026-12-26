import { t } from '@loyc/hydral';
import type { Insets } from '@loyc/hydral';
import {
    type AdornmentPlacement, type ElementKeyEvent, type ElementPointerEvent, type ElementWheelEvent, m, reactive,
    type ScrollBarProps, ScrollerContext, type ScrollerContextValue, type ScrollerProps,
} from '@loyc/hydral/react';
import {
    type AdornmentPosition, computeScrollThumb, getRevealDelta, getScrollerAdornments, getScrollerStates,
    type HoldRepeatLogic, isOnTopOrBottom, layOutAdornments, mergeProps, pickAccessibilityProps, storeScrollPosition,
    useRepeatWhileHeld, useScrollBar,
} from '@loyc/hydral/impl';
import { useId, useRef, useState } from 'react';

import { Box, Text } from '../../host/components.js';
import { CellHeight, CellWidth, type HostNode, type HostStyle } from '../../host/nodes.js';
import { useTuiSession } from '../../host/session.js';
import { getLength, NoSize, replaceAutoSizes, useLayoutSizes, type Size } from '../basics/measuring.js';
import { getStates, pickEvents, useFocused, useWidgetStyle } from '../css/styling.js';

type Axis = 'x' | 'y';

/** A scrolling area. The root holds the part `viewport`, a Box that clips the part `content` and
 *  offsets it by the scroll position, in whole cells; the content's padding is the extra scroll
 *  room that keeps the adornments (parts named `adornment`, drawn over the viewport's edges) from
 *  hiding it. The content is at least as big as the viewport; text in it wraps at the viewport's
 *  width, and wider content scrolls sideways, unless `direction` is `'vertical'` (the content is
 *  exactly as wide as the viewport) or `'horizontal'` (exactly as tall). The terminal has no
 *  scroll bars of its own, so the "platform's" are an `m.VScrollBar` and an `m.HScrollBar` with
 *  the class `platform` along the right and bottom edges, beside the viewport, each shown while
 *  the content overflows that way. The wheel scrolls 60px (3 rows) per notch, sideways with Shift;
 *  keys that the focused widget inside does not use scroll as in a browser (arrows 40px, PageUp and
 *  PageDown by 90% of the view, Home and End to the top and bottom), as they do the outermost
 *  Scroller when nothing has the focus. When the focus moves to a node inside, the Scroller shows
 *  it clear of the adornments, with extra room set by the root style's `scrollPadding`.
 *  The root has the state `fill` or `fit`,
 *  `vertical` or `horizontal` when `direction` says so, and `hidden-scrollbars` when `scrollBars`
 *  is `'none'` or `'stumpy'`. */
export const Scroller = reactive(function Scroller(p: ScrollerProps) {
    const viewId = useId();
    const { session } = useTuiSession();
    const viewRef = useRef<HostNode>(null);
    const adornments = getScrollerAdornments(p);
    // The sizes of the viewport (0), of the content (1) and of the adornments (2 and up)
    const [sizes, onLayoutOf] = useLayoutSizes();
    const view = sizes[0] ?? NoSize, content = sizes[1] ?? NoSize;
    const { positions, insets } = layOutAdornments(
        adornments.map((adornment, i) => ({ at: adornment.at, ...sizes[i + 2] ?? NoSize })), p.gap ?? 4);
    const ranges = { x: Math.max(0, content.width - view.width), y: Math.max(0, content.height - view.height) };
    const scrolls = { x: p.direction !== 'vertical', y: p.direction !== 'horizontal' };
    // The position is the holder's, if given; the state still renders the Scroller again when it
    // changes, for holders without reactivity
    const [own, setOwn] = useState({ x: 0, y: 0 });
    const position = { x: clamp('x', p.scrollX?.get() ?? own.x), y: clamp('y', p.scrollY?.get() ?? own.y) };
    // The position as scrolled last, for input that arrives before React renders again (several
    // turns of the wheel in one read)
    const latest = useRef(position);
    latest.current = position;
    const isPlatform = (p.scrollBars ?? 'platform') === 'platform';
    const bars = { x: isPlatform && scrolls.x && ranges.x > 0, y: isPlatform && scrolls.y && ranges.y > 0 };
    const root = useWidgetStyle('Scroller', p, getScrollerStates(p));
    const viewport = root.part('viewport'), contentPart = viewport.part('content'), adornment = root.part('adornment');
    const room = getScrollRoom(root.style, insets, view);
    const info: ScrollerContextValue = {
        x: { get position() { return latest.current.x; }, contentSize: content.width, viewSize: view.width },
        y: { get position() { return latest.current.y; }, contentSize: content.height, viewSize: view.height },
        viewId, scrollTo,
    };
    const barSize = { width: bars.y ? CellWidth : 0, height: bars.x ? CellHeight : 0 };
    return (
        <ScrollerContext.Provider value={info}>
            <Box {...pickAccessibilityProps(p)} id={p.id} style={root.style}
                 {...mergeProps(undefined, { ...pickEvents(p) }, { onWheel, onKeyDown, onFocusCapture: reveal })}>
                <Box style={besideBarStyle}>
                    <Box ref={viewRef} id={viewId} style={viewport.style} scrollLeft={position.x} scrollTop={position.y}
                         scrollPadding={room} defaultKeyTarget onLayout={onLayoutOf(0)}>
                        <Box style={{ ...contentPart.style, paddingTop: insets.top, paddingRight: insets.right,
                                      paddingBottom: insets.bottom, paddingLeft: insets.left }}
                             onLayout={onLayoutOf(1)}>
                            {contentPart.provideToBox(p.children)}
                        </Box>
                    </Box>
                    {bars.y && <m.VScrollBar className="platform"/>}
                </Box>
                {bars.x && <m.HScrollBar className="platform"/>}
                {adornments.map((item, i) =>
                    <Box key={item.key ?? i} onLayout={onLayoutOf(i + 2)}
                         style={{ ...adornment.style, ...getAdornmentPlace(item.at, positions[i], view, barSize) }}>
                        {adornment.provideToBox(item.content)}
                    </Box>)}
            </Box>
        </ScrollerContext.Provider>
    );

    function scrollTo(axis: Axis, to: number) {
        const next = clamp(axis, to);
        latest.current = { ...latest.current, [axis]: next };
        setOwn(old => old[axis] === next ? old : { ...old, [axis]: next });
        storeScrollPosition(p, axis, next);
    }
    /** Scrolls by `delta` pixels along an axis, if the content scrolls that way; returns whether it
     *  does, so that the wheel or key does not also scroll an enclosing Scroller. */
    function scrollBy(axis: Axis, delta: number): boolean {
        const isUsed = !!delta && scrolls[axis] && ranges[axis] > 0;
        if (isUsed)
            scrollTo(axis, latest.current[axis] + delta);
        return isUsed;
    }
    // Keeps whole cells, between the ends
    function clamp(axis: Axis, to: number): number {
        const unit = axis === 'x' ? CellWidth : CellHeight;
        return Math.max(0, Math.min(ranges[axis], Math.round(to / unit) * unit));
    }
    function onWheel(e: ElementWheelEvent) {
        // With Shift, a notch scrolls as many columns as it would rows
        const [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY / CellHeight * CellWidth, 0] : [e.deltaX, e.deltaY];
        const isUsedX = scrollBy('x', dx), isUsedY = scrollBy('y', dy);
        if (isUsedX || isUsedY)
            e.preventDefault();
    }
    // Unused keys from the focused widget scroll as in a browser. With nothing focused, the
    // session sends keys to the outermost Scroller's viewport.
    function onKeyDown(e: ElementKeyEvent) {
        const page = 0.9 * view.height, line = 40; // as `scrollByLines` does
        const steps: Record<string, [Axis, number]> = {
            ArrowUp: ['y', -line], ArrowDown: ['y', line], ArrowLeft: ['x', -line], ArrowRight: ['x', line],
            PageUp: ['y', -page], PageDown: ['y', page], Home: ['y', -Infinity], End: ['y', Infinity],
        };
        const step = steps[e.key];
        if (step && !e.ctrlKey && !e.altKey && !e.metaKey && (!session.focused || getFocusedInView())
            && scrollBy(...step))
            e.preventDefault();
    }
    // Scrolls the node that is getting the focus into view, leaving the reserved edge room clear
    function reveal() {
        const node = getFocusedInView(), v = viewRef.current?.getBoundingClientRect();
        if (node && v) {
            const area = node.getBoundingClientRect();
            scrollBy('y', getRevealDelta(area.top, area.bottom, v.top + room.top, v.bottom - room.bottom));
            scrollBy('x', getRevealDelta(area.left, area.right, v.left + room.left, v.right - room.right));
        }
    }
    function getFocusedInView(): HostNode | undefined {
        const node = session.focused, viewNode = viewRef.current;
        return node && viewNode && node !== viewNode && viewNode.contains(node) ? node : undefined;
    }
});

/** Gets the edge room reserved by Scroller's focus scrolling and pointer mode: adornment `insets`
 *  plus the style's `scrollPadding`, in whole cells. Percentages use the corresponding viewport
 *  dimension, and `auto` is 0. Each side's padding takes at most half of what the insets and one
 *  row (or column) leave, so that something always shows. */
function getScrollRoom(style: HostStyle, insets: Insets, view: Size): Insets {
    const room = { ...insets };
    const axes = [[CellHeight, view.height, 'top', 'bottom'], [CellWidth, view.width, 'left', 'right']] as const;
    for (const [unit, size, ...sides] of axes) {
        const maxPadding = Math.max(0,
            Math.floor((size - insets[sides[0]] - insets[sides[1]] - unit) / 2 / unit) * unit);
        for (const side of sides) {
            const value = style['scrollPadding' + side[0].toUpperCase() + side.slice(1)];
            const pixels = typeof value === 'number' ? value
                : typeof value === 'string' && value.endsWith('%') ? parseFloat(value) / 100 * size : 0;
            room[side] += Math.min(maxPadding, Math.round(pixels / unit) * unit);
        }
    }
    return room;
}

/** The row that holds the viewport and the platform's vertical scroll bar. */
const besideBarStyle: HostStyle = { flexDirection: 'row', flexGrow: 1, flexShrink: 1 };

/** A horizontal scroll bar, one row tall: the parts `start-arrow` (◀), `track` and `end-arrow` (▶),
 *  in a row. The track is a line (─) on a background; its thumb, an `m.Draggable` with the class
 *  `thumb` that the mouse drags, is drawn in the color of the track's part `thumb` (with the state
 *  `dragging` during a drag) as █, with eighth blocks at its ends so that it moves in eighths of a
 *  cell. Clicking the track beside the thumb scrolls by a page; pressing an arrow scrolls 40px, and
 *  again and again while held. It is in the Tab order while there is something to scroll, and
 *  scrolls with arrow keys, PageUp, PageDown, Home and End. As an adornment of a Scroller, it shows
 *  and changes the Scroller's position. Its length is `computeScrollBarLength`'s plus the arrows,
 *  unless its style sets one. It has the state `disabled` when there is nothing to scroll, and
 *  `focus`. */
export const HScrollBar = reactive(function HScrollBar(p: ScrollBarProps) {
    return renderScrollBar('HScrollBar', 'x', p);
});

/** A vertical scroll bar, one column wide, like `HScrollBar`: ▲, a track of │ and ▼. */
export const VScrollBar = reactive(function VScrollBar(p: ScrollBarProps) {
    return renderScrollBar('VScrollBar', 'y', p);
});

// Called unconditionally by HScrollBar and VScrollBar, so it may use hooks
function renderScrollBar(type: string, axisName: Axis, p: ScrollBarProps) {
    const horizontal = axisName === 'x', unit = horizontal ? CellWidth : CellHeight;
    const bar = useScrollBar(axisName, p);
    const [sizes, onLayoutOf] = useLayoutSizes(); // of the track
    const trackCells = Math.round(getLength(sizes[0], horizontal) / unit);
    // At least a cell long, so that every cell of the thumb reaches one end of the cell or both
    const thumb = computeScrollThumb(trackCells * unit, bar.axis, unit);
    const back = useRepeatWhileHeld(count => bar.scrollByLines(-count));
    const forward = useRepeatWhileHeld(count => bar.scrollByLines(count));
    const [pressedArrow, setPressedArrow] = useState<string>();
    const [dragging, setDragging] = useState(false);
    const [focused, focusEvents] = useFocused();
    const thumbRef = useRef<HostNode>(null);
    const root = useWidgetStyle(type, p, getStates({ disabled: !bar.canScroll, focus: focused }));
    const track = root.part('track'), thumbPart = track.part('thumb', dragging ? ['dragging'] : undefined);
    const thumbCells = getThumbCells(thumb.start / unit, thumb.length / unit, horizontal);
    const colors = { color: thumbPart.style.color };
    const swappedColors = { color: track.style.backgroundColor, backgroundColor: thumbPart.style.color };
    const thumbAt = thumbCells.first * unit;
    return (
        <Box {...pickAccessibilityProps(p)} id={p.id} role="scrollbar" aria-controls={bar.viewId}
             aria-label={horizontal ? t('Scroll horizontally') : t('Scroll vertically')}
             aria-orientation={horizontal ? 'horizontal' : 'vertical'} aria-valuenow={Math.round(bar.axis.position)}
             aria-valuemin={0} aria-valuemax={Math.max(0, Math.round(bar.axis.contentSize - bar.axis.viewSize))}
             tabIndex={bar.canScroll ? 0 : undefined}
             style={replaceAutoSizes(root.style, { [horizontal ? 'width' : 'height']: bar.length + 2 * unit })}
             {...mergeProps(undefined, { ...pickEvents(p) }, {
                 ...focusEvents,
                 onKeyDown: (e: ElementKeyEvent) => {
                     if (bar.onKey(e.key))
                         e.preventDefault();
                 },
             })}>
            {renderArrow('start-arrow', back, horizontal ? '◀' : '▲')}
            <Box style={track.style} onLayout={onLayoutOf(0)}
                 onPointerDown={(e: ElementPointerEvent) => {
                     // Beside the thumb, scroll by a page toward the pointer
                     const area = thumbRef.current?.getBoundingClientRect(), at = horizontal ? e.clientX : e.clientY;
                     if (e.button === 0 && area) {
                         const [start, end] = horizontal ? [area.left, area.right] : [area.top, area.bottom];
                         if (at < start || at >= end)
                             bar.scrollByPages(at < start ? -1 : 1);
                     }
                 }}>
                <Text style={track.textStyle}>
                    {horizontal ? '─'.repeat(trackCells) : Array(trackCells).fill('│').join('\n')}
                </Text>
                {bar.canScroll &&
                    <m.Draggable className="thumb"
                                 {...horizontal ? { xValue: bar.value, xPerPixel: thumb.perPixel }
                                                : { yValue: bar.value, yPerPixel: thumb.perPixel }}
                                 onStartDrag={() => setDragging(true)} onStopDrag={() => setDragging(false)}
                                 tuiBox={{ ref: thumbRef, style: { position: 'absolute', left: horizontal ? thumbAt : 0,
                                                                   top: horizontal ? 0 : thumbAt } }}>
                        <Text style={{ whiteSpace: 'pre' }}>
                            {thumbCells.cells.map((cell, i) =>
                                <Text key={i} style={cell.swapped ? swappedColors : colors}>
                                    {(i && !horizontal ? '\n' : '') + cell.glyph}
                                </Text>)}
                        </Text>
                    </m.Draggable>}
            </Box>
            {renderArrow('end-arrow', forward, horizontal ? '▶' : '▼')}
        </Box>
    );

    // The arrow that the mouse holds has the state `pressed`
    function renderArrow(part: string, repeater: HoldRepeatLogic, glyph: string) {
        const release = () => {
            repeater.stop();
            setPressedArrow(undefined);
        };
        return (
            <Text style={root.part(part, pressedArrow === part ? ['pressed'] : undefined).style} aria-hidden
                  onPointerDown={(e: ElementPointerEvent) => {
                      if (e.button === 0 && bar.canScroll) {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setPressedArrow(part);
                          repeater.start();
                      }
                  }}
                  onPointerUp={release} onPointerCancel={release}>
                {glyph}
            </Text>
        );
    }
}

/** Blocks that fill the lower (or left) n eighths of a cell, by n. */
const lowerBlocks = ' ▁▂▃▄▅▆▇█', leftBlocks = ' ▏▎▍▌▋▊▉█';

/** Gets the cells of a thumb that starts `start` cells into its track and is `length` cells long
 *  (at least one), rounded to eighths of a cell: the index of the first, and the glyph of each.
 *  Fonts have blocks that fill a cell's lower or left eighths, but not its upper or right ones,
 *  so a cell whose upper (or left) part is the thumb's shows the track's lower (or right) part as
 *  a block in the track's color on the thumb's color (`swapped`). */
function getThumbCells(start: number, length: number, horizontal: boolean) {
    const from = Math.round(start * 8), to = Math.round((start + length) * 8);
    const first = Math.floor(from / 8), cells: { glyph: string; swapped: boolean }[] = [];
    for (let i = first; i * 8 < to; i++) {
        // The eighths of this cell that the thumb covers, from its top or left: [a, b)
        const a = Math.max(0, from - i * 8), b = Math.min(8, to - i * 8);
        cells.push(horizontal ? (a === 0 ? getBlock(leftBlocks, b, false) : getBlock(leftBlocks, a, true))
                              : b === 8 ? getBlock(lowerBlocks, 8 - a, false) : getBlock(lowerBlocks, 8 - b, true));
    }
    return { first, cells };

    function getBlock(blocks: string, eighths: number, swapped: boolean) {
        return { glyph: blocks[eighths], swapped };
    }
}

/** The style that puts an adornment where `layOutAdornments` said, in a viewport of the given
 *  size, clear of the platform's scroll bars (`bars`). Its content runs along its edge, and shrinks
 *  to the room left there (a scroll bar has `flexShrink: 1`). */
function getAdornmentPlace(at: AdornmentPlacement, position: AdornmentPosition, view: Size, bars: Size): HostStyle {
    const { fromX, x, fromY, y } = position;
    return {
        flexDirection: isOnTopOrBottom(at) ? 'row' : 'column',
        maxWidth: view.width ? Math.max(0, view.width - (fromX === 'center' ? 0 : x)) : undefined,
        maxHeight: view.height ? Math.max(0, view.height - (fromY === 'center' ? 0 : y)) : undefined,
        left: fromX === 'left' ? x : fromX === 'center' ? view.width / 2 + x : undefined,
        right: fromX === 'right' ? x + bars.width : undefined,
        top: fromY === 'top' ? y : fromY === 'center' ? view.height / 2 + y : undefined,
        bottom: fromY === 'bottom' ? y + bars.height : undefined,
    };
}
