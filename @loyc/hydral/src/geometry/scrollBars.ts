import { clamp } from '../all-purpose/numbers.js';

/** The scroll position, the content's size and the visible size along one axis, in pixels. */
export interface ScrollAxis {
    position: number;
    contentSize: number;
    viewSize: number;
}

/** Computes a scroll bar's preferred track length: a base thumb size of 5% of the visible size,
 *  clamped to 16–40 device-independent pixels, times the content size over the visible size.
 *  The head caps the track at the room left along its edge after the arrows, shrinking the thumb
 *  in proportion. When there is nothing to scroll, the track is as long as the base thumb size. */
export function computeScrollBarLength(axis: ScrollAxis): number {
    const thumb = clamp(0.05 * axis.viewSize, 16, 40);
    return axis.contentSize > axis.viewSize && axis.viewSize > 0 ? thumb * axis.contentSize / axis.viewSize : thumb;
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
        const position = clamp(axis.position, 0, range);
        return { start: travel * position / range, length, perPixel: travel > 0 ? range / travel : 0 };
    }
}

/** Gets how far to scroll so that a span from `start` to `end` shows between `viewStart` and
 *  `viewEnd` (a viewport's edges less its scroll padding), scrolling as little as it can: 0 if it
 *  shows already, or if it is too long to show whole, enough to bring its start to `viewStart`. */
export function getRevealDelta(start: number, end: number, viewStart: number, viewEnd: number): number {
    return start < viewStart ? start - viewStart : Math.max(0, Math.min(end - viewEnd, start - viewStart));
}
