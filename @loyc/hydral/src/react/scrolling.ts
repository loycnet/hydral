import { createContext, createElement, useContext, useEffect, useState } from 'react';

import type { Holder } from '../holders.js';
import type { AdornmentPlace, ScrollBarProps, ScrollerAdornment, ScrollerProps } from './layoutContracts.js';
import { m } from './registry.js';

// Head-neutral behavior and geometry of a Scroller, its adornments and its scroll bars.

/** The scroll position, the content's size and the visible size along one axis, in pixels. */
export interface ScrollAxis {
    position: number;
    contentSize: number;
    viewSize: number;
}

/** What a Scroller tells the widgets inside it, such as its scroll bars. */
export interface ScrollerInfo {
    x: ScrollAxis;
    y: ScrollAxis;
    scrollTo(axis: 'x' | 'y', position: number): void;
    /** Registers a scroll bar so heads such as React Native can update it while scrolling.
     *  Returns a function that unregisters it. */
    addScrollBar?(): () => void;
    /** The id of the element that scrolls, for `aria-controls`. */
    viewId?: string;
}

/** Connects a Scroller's descendants to its dimensions and scrolling controls. */
export const ScrollerContext = createContext<ScrollerInfo | undefined>(undefined);

/** Gets a Scroller's adornments: `p.adornments`, followed by the stumpy scroll bars if
 *  `p.scrollBars` is `'stumpy'`. */
export function getScrollerAdornments(p: ScrollerProps): readonly ScrollerAdornment[] {
    const adornments = p.adornments ?? [];
    return p.scrollBars !== 'stumpy' ? adornments : [
        ...adornments,
        { key: 'stumpy-v', at: 'right-bottom', content: createElement(m.VScrollBar) },
        { key: 'stumpy-h', at: 'bottom-right', content: createElement(m.HScrollBar) },
    ];
}

/** Gets the states of a Scroller's root: `fill` or `fit`, `vertical` or `horizontal` unless it
 *  scrolls both ways, and `hidden-scrollbars` if it hides the platform's scroll bars. */
export function getScrollerStates(p: ScrollerProps): string[] {
    const direction = p.direction ?? 'both';
    return [p.sizing ?? 'fill', ...direction !== 'both' ? [direction] : [],
        ...arePlatformScrollBarsHidden(p) ? ['hidden-scrollbars'] : []];
}

/** Reports whether a Scroller hides the platform's scroll bars (`scrollBars` is `'none'` or
 *  `'stumpy'`). */
export function arePlatformScrollBarsHidden(p: ScrollerProps): boolean {
    return (p.scrollBars ?? 'platform') !== 'platform';
}

/** Counts the scroll bars that register with a Scroller (`ScrollerInfo.addScrollBar`). */
export function useScrollBarCount() {
    const [count, setCount] = useState(0);
    const [addScrollBar] = useState(() => () => {
        setCount(n => n + 1);
        return () => setCount(n => n - 1);
    });
    return [count, addScrollBar] as const;
}

/** Sets a Scroller's `scrollX` or `scrollY` holder to the scroll position, unless it holds it. */
export function storeScrollPosition(p: ScrollerProps, axis: 'x' | 'y', position: number) {
    const holder = axis === 'x' ? p.scrollX : p.scrollY;
    if (holder && holder.get() !== position)
        holder.set(position);
}

/** What `useScrollBar` gives a scroll bar. */
export interface ScrollBarState {
    /** The scroll position, in a holder whose `set` scrolls, within the scrollable range. */
    value: Holder<number>;
    axis: ScrollAxis;
    /** The track's preferred length in pixels, without arrows (see `computeScrollBarLength`). */
    length: number;
    /** Whether the content is larger than the visible part. */
    canScroll: boolean;
    /** The id of the element that scrolls, if the scroll bar belongs to a Scroller. */
    viewId: string | undefined;
    /** Scrolls by `pages` times 90% of the visible size, keeping a little in view. */
    scrollByPages(pages: number): void;
    /** Scrolls by `lines` times 40 pixels, as an arrow key or a scroll bar's arrow does. */
    scrollByLines(lines: number): void;
    /** Where the thumb goes in a track of the given length (see `computeScrollThumb`). */
    getThumb(trackLength: number): ScrollThumb;
    /** Handles a key, named as in `KeyboardEvent.key`: arrow keys scroll by 40 pixels, PageUp
     *  and PageDown by a page, Home and End to either end. Returns true if the key was used. */
    onKey(key: string): boolean;
}

/** Head-neutral behavior of a scroll bar for the `x` or `y` axis. Without a `value` prop, the
 *  scroll bar shows and changes the enclosing Scroller's position. */
export function useScrollBar(axisName: 'x' | 'y', p: ScrollBarProps): ScrollBarState {
    const scroller = useContext(ScrollerContext);
    const addScrollBar = p.value ? undefined : scroller?.addScrollBar;
    useEffect(() => addScrollBar?.(), [addScrollBar]);
    // Holders without reactivity can change without rendering the scroll bar again.
    const getPosition = () => p.value ? p.value.get() : scroller?.[axisName].position ?? 0;
    const position = getPosition();
    const axis: ScrollAxis = {
        position,
        contentSize: p.contentSize ?? scroller?.[axisName].contentSize ?? 0,
        viewSize: p.viewSize ?? scroller?.[axisName].viewSize ?? 0,
    };
    const range = Math.max(0, axis.contentSize - axis.viewSize);
    const value: Holder<number> = {
        get: () => position,
        set(proposed: number) {
            const next = Math.max(0, Math.min(range, proposed));
            if (p.value)
                p.value.set(next);
            else
                scroller?.scrollTo(axisName, next);
        },
    };
    const scrollByPages = (pages: number) => value.set(getPosition() + pages * 0.9 * axis.viewSize);
    const scrollByLines = (lines: number) => value.set(getPosition() + lines * 40);
    return {
        value, axis, length: computeScrollBarLength(axis), canScroll: range > 0,
        viewId: p.value ? undefined : scroller?.viewId, scrollByPages, scrollByLines,
        getThumb: trackLength => computeScrollThumb(trackLength, axis, 0),
        onKey(key: string) {
            const lineKeys = axisName === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
            const lines = key === lineKeys[0] ? -1 : key === lineKeys[1] ? 1 : 0;
            const pages = key === 'PageUp' ? -1 : key === 'PageDown' ? 1 : 0;
            if (lines)
                scrollByLines(lines);
            else if (pages)
                scrollByPages(pages);
            else if (key === 'Home' || key === 'End')
                value.set(key === 'Home' ? 0 : range);
            return !!(lines || pages) || key === 'Home' || key === 'End';
        },
    };
}

/** Where a scroll bar's thumb goes, from `computeScrollThumb`. */
export interface ScrollThumb {
    /** The distance in pixels from the start of the track to the thumb. */
    start: number;
    /** The thumb's length in pixels. */
    length: number;
    /** How many pixels the content scrolls when the thumb moves one pixel. */
    perPixel: number;
}

/** Computes a scroll bar's preferred track length: a base thumb size of 5% of the visible size,
 *  clamped to 16–40 device-independent pixels, times the content size over the visible size.
 *  The head caps the track at the room left along its edge after the arrows, shrinking the thumb
 *  in proportion. When there is nothing to scroll, the track is as long as the base thumb size. */
export function computeScrollBarLength(axis: ScrollAxis): number {
    const thumb = Math.min(40, Math.max(16, 0.05 * axis.viewSize));
    return axis.contentSize > axis.viewSize && axis.viewSize > 0 ? thumb * axis.contentSize / axis.viewSize : thumb;
}

/** Computes where a scroll bar's thumb goes: its length is the track's length in proportion to
 *  the visible part of the content, but at least `minLength`; it fills the track if there is
 *  nothing to scroll. Scroll bar widgets pass zero for `minLength` so that a capped bar's thumb
 *  shrinks in proportion. */
export function computeScrollThumb(trackLength: number, axis: ScrollAxis, minLength = 20): ScrollThumb {
    const range = axis.contentSize - axis.viewSize;
    if (range <= 0 || trackLength <= 0) {
        return { start: 0, length: Math.max(0, trackLength), perPixel: 0 };
    } else {
        const length = Math.min(trackLength, Math.max(minLength, trackLength * axis.viewSize / axis.contentSize));
        const travel = trackLength - length;
        const position = Math.max(0, Math.min(range, axis.position));
        return { start: travel * position / range, length, perPixel: travel > 0 ? range / travel : 0 };
    }
}

/** An adornment's place and measured size, for `layoutAdornments`. */
export interface AdornmentBox {
    at: AdornmentPlace;
    width: number;
    height: number;
}

/** Where `layoutAdornments` puts an adornment: `x` is the distance in pixels from the visible
 *  area's edge named by `fromX` to the adornment's nearest edge, or for `'center'`, from the
 *  area's center line to the adornment's left edge (often negative). `y` is likewise. */
export interface AdornmentPosition {
    x: number;
    y: number;
    fromX: 'left' | 'center' | 'right';
    fromY: 'top' | 'center' | 'bottom';
}

/** Gets how far to scroll so that a span from `start` to `end` shows between `viewStart` and
 *  `viewEnd` (a viewport's edges less its scroll padding), scrolling as little as it can: 0 if it
 *  shows already, and if it is too long to show whole, as far as brings its start to `viewStart`. */
export function getRevealDelta(start: number, end: number, viewStart: number, viewEnd: number): number {
    return start < viewStart ? start - viewStart : Math.max(0, Math.min(end - viewEnd, start - viewStart));
}

/** Space in pixels at each edge of an area. */
export interface Insets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

/** Adornment positions and reserved scroll room, from `layoutAdornments`. */
export interface AdornmentLayout {
    /** The position of each adornment, in the order given. */
    positions: AdornmentPosition[];
    /** The extra scroll room at each edge: the thickness of the thickest adornment there. */
    insets: Insets;
}

type Edge = keyof Insets;

/** Lays out a Scroller's adornments. Adornments with the same place form a stack along their
 *  edge, starting at the end that the place names, in the order given, with `gap` pixels
 *  between them; a `center` stack is centered on its edge. Two stacks that start at the same
 *  corner (such as `top-right` and `right-top`) would overlap, so the stack whose first
 *  adornment comes later in `boxes` starts `gap` pixels past the other stack's thickness. */
export function layoutAdornments(boxes: readonly AdornmentBox[], gap: number): AdornmentLayout {
    const insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
    const stacks = new Map<string, number[]>(); // indexes of the boxes in each place
    boxes.forEach((box, i) => {
        const edge = getEdge(box.at);
        insets[edge] = Math.max(insets[edge], getThickness(box));
        const stack = stacks.get(box.at);
        if (stack)
            stack.push(i);
        else
            stacks.set(box.at, [i]);
    });
    const positions: AdornmentPosition[] = [];
    for (const [at, stack] of stacks) {
        const [edge, end] = at.split('-') as [Edge, Edge | 'center'];
        let offset = 0;
        if (end === 'center') {
            offset = -(sumOf(stack, getLength) + gap * (stack.length - 1)) / 2;
        } else {
            const crossing = stacks.get(`${end}-${edge}`);
            if (crossing && crossing[0] < stack[0])
                offset = Math.max(...crossing.map(i => getThickness(boxes[i]))) + gap;
        }
        for (const i of stack) {
            positions[i] = edge === 'top' || edge === 'bottom'
                ? { fromY: edge, y: 0, fromX: end as AdornmentPosition['fromX'], x: offset }
                : { fromX: edge, x: 0, fromY: end as AdornmentPosition['fromY'], y: offset };
            offset += getLength(i) + gap;
        }
    }
    return { positions, insets };

    // The adornment's size along its edge
    function getLength(i: number): number {
        const box = boxes[i];
        return isOnTopOrBottom(box.at) ? box.width : box.height;
    }
}

function getEdge(at: AdornmentPlace): Edge {
    return at.slice(0, at.indexOf('-')) as Edge;
}

/** Reports whether the place is on the top or bottom edge, so its stack runs across the area. */
export function isOnTopOrBottom(at: AdornmentPlace): boolean {
    return at.startsWith('top') || at.startsWith('bottom');
}

/** The adornment's size away from its edge. */
function getThickness(box: AdornmentBox): number {
    return isOnTopOrBottom(box.at) ? box.height : box.width;
}

function sumOf(indexes: readonly number[], getValue: (i: number) => number): number {
    return indexes.reduce((sum, i) => sum + getValue(i), 0);
}
