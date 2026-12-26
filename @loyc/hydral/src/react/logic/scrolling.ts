import { createContext, createElement, useContext, useEffect, useState } from 'react';

import {
    computeScrollBarLength, computeScrollThumb, type ScrollAxis, type ScrollThumb,
} from '../../geometry/scrollBars.js';
import type { Holder } from '../../holders/holders.js';
import type { ScrollBarProps, ScrollerAdornment, ScrollerProps } from '../contracts/layoutContracts.js';
import { m } from '../framework/registry.js';
import { clamp } from '../../all-purpose/numbers.js';

// Head-neutral behavior of a Scroller and its scroll bars. Their geometry is in geometry/.

/** What a Scroller tells the components inside it, such as its scroll bars. */
export interface ScrollerContextValue {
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
export const ScrollerContext = createContext<ScrollerContextValue | undefined>(undefined);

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
export interface ScrollBarLogic {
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
export function useScrollBar(axisName: 'x' | 'y', p: ScrollBarProps): ScrollBarLogic {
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
            const next = clamp(proposed, 0, range);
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
