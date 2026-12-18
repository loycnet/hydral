import { t } from '@holders/core';
import {
    arePlatformScrollBarsHidden, getScrollerAdornments, layoutAdornments, m, reactive, ScrollerContext,
    storeScrollPosition, useRepeatWhileHeld, useScrollBar, type AdornmentPosition, type FullScrollBarProps,
    type FullScrollerProps, type HeldRepeater, type ScrollAxis, type ScrollerInfo,
} from '@holders/core/react';
import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';

import { assignRef, useMeasurement } from './measuring.js';
import { joinClasses, partClass, useWidgetStyle } from './styling.js';

/** What a Scroller measures after rendering, scrolling and resizing. */
interface ScrollerMeasurement {
    x: ScrollAxis;
    y: ScrollAxis;
    /** The width of the browser's vertical scroll bar and the height of its horizontal one. */
    barWidth: number;
    barHeight: number;
    adornments: Array<{ width: number; height: number }>;
}

const noAxis: ScrollAxis = { position: 0, contentSize: 0, viewSize: 0 };
const unmeasured: ScrollerMeasurement = { x: noAxis, y: noAxis, barWidth: 0, barHeight: 0, adornments: [] };
const noSize = { width: 0, height: 0 };

/** A scrolling area. The root holds the part `viewport`, which scrolls, and the adornments (parts
 *  named `adornment`), which are drawn over the viewport's edges. The viewport holds the part
 *  `content`, whose padding is the extra scroll room that keeps the adornments from hiding the
 *  content. The root has the state `fill` or `fit`, and `hidden-scrollbars` when `scrollBars` is
 *  `'none'` or `'stumpy'`, which hides the browser's scroll bars (on both axes, since CSS cannot
 *  hide one). */
export const Scroller = reactive(function Scroller(p: FullScrollerProps) {
    const viewId = useId();
    const rootRef = useRef<HTMLDivElement>(null), viewRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null), adornmentRefs = useRef<Array<HTMLDivElement | null>>([]);
    const adornments = getScrollerAdornments(p);
    const [measured, measureAgain] = useMeasurement(
        measure, unmeasured, () => [viewRef.current, contentRef.current, ...adornmentRefs.current]);
    const { positions, insets } = layoutAdornments(
        adornments.map((adornment, i) => ({ at: adornment.at, ...measured.adornments[i] ?? noSize })),
        p.gap ?? 4);
    const padding = `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px`;
    const [wantedX, wantedY] = [p.scrollX?.get(), p.scrollY?.get()];
    // Runs again when the padding changes, since the browser may have limited the position to the
    // scroll room that existed before
    useLayoutEffect(() => {
        const view = viewRef.current;
        if (view) {
            if (wantedX !== undefined && Math.abs(view.scrollLeft - wantedX) >= 1)
                view.scrollLeft = wantedX;
            if (wantedY !== undefined && Math.abs(view.scrollTop - wantedY) >= 1)
                view.scrollTop = wantedY;
        }
    }, [wantedX, wantedY, padding]);
    useWheelForwarding(rootRef, viewRef);
    const root = useWidgetStyle('Scroller', p,
                                [p.sizing ?? 'fill', ...arePlatformScrollBarsHidden(p) ? ['hidden-scrollbars'] : []]);
    const info: ScrollerInfo = { x: measured.x, y: measured.y, viewId, scrollTo };
    const html = p.htmlViewport;
    return (
        <ScrollerContext.Provider value={info}>
            <div ref={rootRef} {...root} id={p.id}>
                <div {...html} id={viewId} className={joinClasses(partClass('viewport'), html?.className)}
                     ref={element => {
                         viewRef.current = element;
                         assignRef(html?.ref, element);
                     }}
                     onScroll={e => {
                         html?.onScroll?.(e);
                         onScroll();
                     }}>
                    <div ref={contentRef} className={partClass('content')} style={{ padding }}>
                        {p.children}
                    </div>
                </div>
                {adornments.map((adornment, i) =>
                    <div key={adornment.key ?? i} ref={element => { adornmentRefs.current[i] = element; }}
                         className={partClass('adornment')} style={getAdornmentStyle(positions[i], measured)}>
                        {adornment.content}
                    </div>)}
            </div>
        </ScrollerContext.Provider>
    );

    function measure(): ScrollerMeasurement {
        const view = viewRef.current;
        return !view ? unmeasured : {
            x: { position: view.scrollLeft, contentSize: view.scrollWidth, viewSize: view.clientWidth },
            y: { position: view.scrollTop, contentSize: view.scrollHeight, viewSize: view.clientHeight },
            barWidth: view.offsetWidth - view.clientWidth,
            barHeight: view.offsetHeight - view.clientHeight,
            adornments: adornments.map((_, i) => {
                const element = adornmentRefs.current[i];
                return { width: element?.offsetWidth ?? 0, height: element?.offsetHeight ?? 0 };
            }),
        };
    }
    function onScroll() {
        const view = viewRef.current;
        if (view) {
            storeScrollPosition(p, 'x', view.scrollLeft);
            storeScrollPosition(p, 'y', view.scrollTop);
        }
        measureAgain();
    }
    function scrollTo(axis: 'x' | 'y', position: number) {
        const view = viewRef.current;
        if (view) {
            if (axis === 'x')
                view.scrollLeft = position;
            else
                view.scrollTop = position;
            onScroll(); // now rather than in the scroll event, so that the scroll bars follow at once
        }
    }
});

/** A horizontal scroll bar: the parts `start-arrow`, `track` and `end-arrow`, in a row. The
 *  track holds a thumb (an `m.Draggable` with the class `h-thumb`), and each arrow holds a
 *  `glyph`. As an adornment of a Scroller, it shows and changes the Scroller's position. The
 *  track's default width is `computeScrollBarLength`'s (the CSS variable `--h-scrollbar-length`),
 *  unless a theme or `style` sets one. Clicking the track scrolls by a page; pressing an arrow
 *  scrolls 40px, and again and again while held. It has the state `disabled` when there is nothing
 *  to scroll. */
export const HScrollBar = reactive(function HScrollBar(p: FullScrollBarProps) {
    return renderScrollBar('HScrollBar', 'x', p);
});

/** A vertical scroll bar, like `HScrollBar`. */
export const VScrollBar = reactive(function VScrollBar(p: FullScrollBarProps) {
    return renderScrollBar('VScrollBar', 'y', p);
});

// Called unconditionally by HScrollBar and VScrollBar, so it may use hooks
function renderScrollBar(type: string, axisName: 'x' | 'y', p: FullScrollBarProps) {
    const horizontal = axisName === 'x';
    const bar = useScrollBar(axisName, p);
    const trackRef = useRef<HTMLDivElement>(null);
    const [trackLength] = useMeasurement(() => {
        const track = trackRef.current;
        return !track ? 0 : horizontal ? track.clientWidth : track.clientHeight;
    }, 0, () => [trackRef.current]);
    const thumb = bar.getThumb(trackLength);
    const back = useRepeatWhileHeld(() => bar.scrollByLines(-1));
    const forward = useRepeatWhileHeld(() => bar.scrollByLines(1));
    const root = useWidgetStyle(type, p, bar.canScroll ? undefined : ['disabled']);
    const style = { '--h-scrollbar-length': `${bar.length}px`, ...root.style };
    return (
        <div {...root} style={style} id={p.id} role="scrollbar" aria-controls={bar.viewId}
             aria-label={horizontal ? t('Scroll horizontally') : t('Scroll vertically')}
             aria-orientation={horizontal ? 'horizontal' : 'vertical'} aria-valuenow={Math.round(bar.axis.position)}
             aria-valuemin={0} aria-valuemax={Math.max(0, Math.round(bar.axis.contentSize - bar.axis.viewSize))}
             tabIndex={bar.canScroll ? 0 : undefined}
             onKeyDown={e => {
                 if (bar.onKey(e.key))
                     e.preventDefault();
             }}>
            {renderArrow('start-arrow', back)}
            <div ref={trackRef} className={partClass('track')}
                 onPointerDown={e => {
                     if (e.button === 0 && e.target === e.currentTarget) {
                         const track = e.currentTarget.getBoundingClientRect();
                         const at = horizontal ? e.clientX - track.left : e.clientY - track.top;
                         bar.scrollByPages(at < thumb.start ? -1 : 1);
                     }
                 }}>
                <m.Draggable className={partClass('thumb')}
                             {...horizontal ? { xValue: bar.value, xPerPixel: thumb.perPixel }
                                            : { yValue: bar.value, yPerPixel: thumb.perPixel }}
                             htmlDiv={{ style: horizontal ? { left: thumb.start, width: thumb.length }
                                                          : { top: thumb.start, height: thumb.length } }}/>
            </div>
            {renderArrow('end-arrow', forward)}
        </div>
    );

    // The arrows are hidden from screen readers, which use the scroll bar's keys instead. An arrow
    // keeps the pointer while held, so that releasing it anywhere stops the repetition.
    function renderArrow(part: string, repeater: HeldRepeater) {
        return (
            <div className={partClass(part)} aria-hidden
                 onPointerDown={e => {
                     if (e.button === 0 && bar.canScroll) {
                         e.preventDefault(); // keeps the focus where it was
                         e.currentTarget.setPointerCapture(e.pointerId);
                         repeater.start();
                     }
                 }}
                 onPointerUp={repeater.stop} onPointerCancel={repeater.stop} onLostPointerCapture={repeater.stop}>
                <div className={partClass('glyph')}/>
            </div>
        );
    }
}

/** Scrolls the viewport when the mouse wheel turns over an adornment, as it would over the
 *  browser's scroll bars. React's wheel listeners are passive, so they cannot stop the page from
 *  scrolling as well; this listener is not. */
function useWheelForwarding(rootRef: RefObject<HTMLElement | null>, viewRef: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const root = rootRef.current;
        if (root) {
            const onWheel = (e: WheelEvent) => {
                const view = viewRef.current;
                if (view && !e.defaultPrevented && e.target instanceof Node && !view.contains(e.target)) {
                    e.preventDefault();
                    // deltaMode 1 counts lines and 2 counts pages, rather than pixels
                    const [scaleX, scaleY] = e.deltaMode === 1 ? [16, 16]
                        : e.deltaMode === 2 ? [view.clientWidth, view.clientHeight] : [1, 1];
                    view.scrollBy(e.deltaX * scaleX, e.deltaY * scaleY);
                }
            };
            root.addEventListener('wheel', onWheel, { passive: false });
            return () => root.removeEventListener('wheel', onWheel);
        }
    }, [rootRef, viewRef]);
}

/** The inline style that puts an adornment where `layoutAdornments` said, clear of the browser's
 *  scroll bars, and keeps it from reaching past the far end of its edge. */
function getAdornmentStyle(position: AdornmentPosition, measured: ScrollerMeasurement): CSSProperties {
    const { fromX, x, fromY, y } = position, { barWidth, barHeight } = measured;
    return {
        maxWidth: getMaxLength((fromX === 'center' ? 0 : x) + barWidth),
        maxHeight: getMaxLength((fromY === 'center' ? 0 : y) + barHeight),
        left: fromX === 'left' ? x : fromX === 'center' ? `calc(50% + ${x - barWidth / 2}px)` : undefined,
        right: fromX === 'right' ? x + barWidth : undefined,
        top: fromY === 'top' ? y : fromY === 'center' ? `calc(50% + ${y - barHeight / 2}px)` : undefined,
        bottom: fromY === 'bottom' ? y + barHeight : undefined,
    };

    function getMaxLength(taken: number): string {
        return taken ? `calc(100% - ${taken}px)` : '100%';
    }
}
