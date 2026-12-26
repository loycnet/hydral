import { t } from '@loyc/hydral';
import {
    type AdornmentPlacement, m, reactive, type ScrollBarProps, ScrollerContext, type ScrollerContextValue,
    type ScrollerProps,
} from '@loyc/hydral/react';
import {
    type AdornmentPosition, arePlatformScrollBarsHidden, getScrollerAdornments, getScrollerStates,
    type HoldRepeatLogic, isOnTopOrBottom, layOutAdornments, mergeRefs, storeScrollPosition, useRepeatWhileHeld,
    useScrollBar, useScrollBarCount,
} from '@loyc/hydral/impl';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance, type ViewStyle } from 'react-native';

import { ScrollBarThickness } from '../css/defaults.js';
import { getLength, NoSize, useLayoutSizes, type Size } from '../basics/measuring.js';
import { useWidgetStyle } from '../css/styling.js';
import { useWidgetEvents } from '../hooks/events.js';
import { getStepActions } from '../hooks/touch.js';

/** A scrolling area: a vertical ScrollView (the part `viewport`) holding a horizontal one, which
 *  holds the part `content`, whose padding is the extra scroll room that keeps the adornments
 *  (parts named `adornment`, which are drawn over the viewport's edges) from hiding the content.
 *  The content is at least as wide and tall as the viewport, but text in it does not wrap at
 *  the viewport's width, since the horizontal ScrollView lets it be as wide as it likes, unless
 *  `direction` is `'vertical'`, which makes the content as wide as the viewport and turns off
 *  horizontal scrolling (`'horizontal'` does the reverse). The root has the state `fill` or
 *  `fit`, `vertical` or `horizontal` when `direction` says so, and `hidden-scrollbars` when
 *  `scrollBars` is `'none'` or `'stumpy'`, which hides React Native's scroll indicators.
 *  Scrolling renders the Scroller and its scroll bars again if it has scroll bars, but never its
 *  children.
 *  `nativeScrollView` passes props to the vertical ScrollView. */
export const Scroller = reactive(function Scroller(p: ScrollerProps) {
    const viewRefs = { x: useRef<ScrollViewInstance>(null), y: useRef<ScrollViewInstance>(null) };
    const adornments = getScrollerAdornments(p);
    const [scrollBarCount, addScrollBar] = useScrollBarCount();
    // The sizes of the viewport (0) and of the adornments (1 and up)
    const [sizes, onLayoutOf] = useLayoutSizes();
    const view = sizes[0] ?? NoSize;
    const [content, setContent] = useState(NoSize);
    // Only scroll bars show the position, so scrolling renders the Scroller again only if it has
    // scroll bars
    const position = useRef({ x: 0, y: 0 });
    const [, setScrollCount] = useState(0);
    const { positions, insets } = layOutAdornments(
        adornments.map((adornment, i) => ({ at: adornment.at, ...sizes[i + 1] ?? NoSize })), p.gap ?? 4);
    const wanted = { x: p.scrollX?.get(), y: p.scrollY?.get() };
    // Runs again once the content is measured, since a ScrollView cannot scroll before that
    useEffect(() => {
        for (const axis of ['x', 'y'] as const) {
            const range = Math.max(0, getLength(content, axis === 'x') - getLength(view, axis === 'x'));
            const target = wanted[axis] === undefined ? undefined : Math.min(wanted[axis], range);
            if (target !== undefined && Math.abs(position.current[axis] - target) >= 1)
                scrollView(axis, target);
        }
    }, [wanted.x, wanted.y, content.width, content.height, view.width, view.height]);
    const hidesIndicators = arePlatformScrollBarsHidden(p);
    const root = useWidgetStyle('Scroller', p, getScrollerStates(p));
    const fills = p.sizing !== 'fit';
    const [scrollsX, scrollsY] = [p.direction !== 'vertical', p.direction !== 'horizontal'];
    const viewport = root.part('viewport'), contentPart = viewport.part('content'), adornment = root.part('adornment');
    const info: ScrollerContextValue = {
        x: { position: position.current.x, contentSize: content.width, viewSize: view.width },
        y: { position: position.current.y, contentSize: content.height, viewSize: view.height },
        addScrollBar,
        scrollTo(axis: 'x' | 'y', to: number) {
            scrollView(axis, to);
            onScrolled(axis, to); // now rather than in the scroll event, so that the scroll bars follow at once
        },
    };
    const native = p.nativeScrollView;
    const events = useWidgetEvents(p);
    return (
        <ScrollerContext.Provider value={info}>
            <View {...events} nativeID={p.id} style={root.view}>
                <ScrollView scrollEnabled={scrollsY} {...native} ref={mergeRefs(viewRefs.y, native?.ref)}
                            style={[viewport.view, native?.style]} nestedScrollEnabled
                            scrollEventThrottle={16} showsVerticalScrollIndicator={!hidesIndicators}
                            onLayout={e => {
                                onLayoutOf(0)(e);
                                native?.onLayout?.(e);
                            }}
                            onContentSizeChange={(width, height) => {
                                setContent(old => ({ ...old, height }));
                                native?.onContentSizeChange?.(width, height);
                            }}
                            onScroll={e => {
                                onScrolled('y', e.nativeEvent.contentOffset.y);
                                native?.onScroll?.(e);
                            }}>
                    {/* A horizontal ScrollView's content container is a row by default, and the
                        part's style omits `flexDirection: 'column'`, the default elsewhere */}
                    <ScrollView ref={viewRefs.x} horizontal scrollEnabled={scrollsX}
                                // With `fit`, the viewport is as tall as this, so its height must not set it
                                style={fills && { [scrollsY ? 'minHeight' : 'height']: view.height }}
                                contentContainerStyle={[{ flexDirection: 'column' }, contentPart.view, {
                                    [scrollsX ? 'minWidth' : 'width']: view.width,
                                    ...!scrollsY && fills && { height: view.height }, paddingTop: insets.top,
                                    paddingRight: insets.right,
                                    paddingBottom: insets.bottom, paddingLeft: insets.left,
                                }]}
                                scrollEventThrottle={16} showsHorizontalScrollIndicator={!hidesIndicators}
                                onContentSizeChange={width => setContent(old => ({ ...old, width }))}
                                onScroll={e => onScrolled('x', e.nativeEvent.contentOffset.x)}>
                        {contentPart.provideToView(p.children)}
                    </ScrollView>
                </ScrollView>
                {adornments.map((item, i) =>
                    <View key={item.key ?? i} style={[adornment.view, getAdornmentPlace(item.at, positions[i], view)]}
                          onLayout={onLayoutOf(i + 1)}>
                        {adornment.provideToView(item.content)}
                    </View>)}
            </View>
        </ScrollerContext.Provider>
    );

    function onScrolled(axis: 'x' | 'y', to: number) {
        position.current = { ...position.current, [axis]: to };
        storeScrollPosition(p, axis, to);
        if (scrollBarCount)
            setScrollCount(n => n + 1);
    }
    function scrollView(axis: 'x' | 'y', to: number) {
        viewRefs[axis].current?.scrollTo(axis === 'x' ? { x: to, animated: false } : { y: to, animated: false });
    }
});

/** A horizontal scroll bar: the parts `start-arrow`, `track` and `end-arrow`, in a row. The track
 *  holds a thumb (an `m.Draggable` with the class `thumb`), and each arrow holds a `glyph`. As an
 *  adornment of a Scroller, it shows and changes the Scroller's position. A touch on the track
 *  scrolls by a page, and so do the screen reader's increment and decrement actions. Pressing an
 *  arrow scrolls 40px and repeats while held. The track and thumb respond only to touches on
 *  themselves, so that they never take a touch meant for the content beside them; the arrows,
 *  which are small, also to touches up to 6 pixels outside them. The bar's length is
 *  `computeScrollBarLength`'s plus the arrows, unless `style` sets one. It has the state `disabled` when there is nothing to scroll. */
export const HScrollBar = reactive(function HScrollBar(p: ScrollBarProps) {
    return renderScrollBar('HScrollBar', 'x', p);
});

/** A vertical scroll bar, like `HScrollBar`. */
export const VScrollBar = reactive(function VScrollBar(p: ScrollBarProps) {
    return renderScrollBar('VScrollBar', 'y', p);
});

// Called unconditionally by HScrollBar and VScrollBar, so it may use hooks
function renderScrollBar(type: string, axisName: 'x' | 'y', p: ScrollBarProps) {
    const horizontal = axisName === 'x';
    const bar = useScrollBar(axisName, p);
    const [sizes, onLayoutOf] = useLayoutSizes(); // of the track
    const thumb = bar.getThumb(getLength(sizes[0], horizontal));
    const back = useRepeatWhileHeld(count => bar.scrollByLines(-count));
    const forward = useRepeatWhileHeld(count => bar.scrollByLines(count));
    const [pressedArrow, setPressedArrow] = useState<string>();
    const root = useWidgetStyle(type, p, bar.canScroll ? undefined : ['disabled']), track = root.part('track');
    const length = bar.length + 2 * ScrollBarThickness;
    const events = useWidgetEvents(p);
    return (
        <View {...events} nativeID={p.id} style={[{ [horizontal ? 'width' : 'height']: length }, root.view]}
              role="scrollbar"
              aria-label={horizontal ? t('Scroll horizontally') : t('Scroll vertically')}
              aria-valuenow={Math.round(bar.axis.position)} aria-valuemin={0}
              aria-valuemax={Math.max(0, Math.round(bar.axis.contentSize - bar.axis.viewSize))}
              {...getStepActions(steps => bar.scrollByPages(steps))}>
            {renderArrow('start-arrow', back)}
            <View style={track.view} onLayout={onLayoutOf(0)}
                  onStartShouldSetResponder={() => bar.canScroll}
                  onResponderGrant={e => {
                      const at = horizontal ? e.nativeEvent.locationX : e.nativeEvent.locationY;
                      bar.scrollByPages(at < thumb.start ? -1 : 1);
                  }}>
                {track.provideToView(
                    <m.Draggable className="thumb"
                                 {...horizontal ? { xValue: bar.value, xPerPixel: thumb.perPixel }
                                                : { yValue: bar.value, yPerPixel: thumb.perPixel }}
                                 nativeView={{
                                     style: horizontal ? { left: thumb.start, width: thumb.length }
                                                       : { top: thumb.start, height: thumb.length },
                                 }}/>)}
            </View>
            {renderArrow('end-arrow', forward)}
        </View>
    );

    // The arrows are hidden from screen readers, which use the scroll bar's actions instead. The one
    // held has the state `pressed`.
    function renderArrow(name: string, repeater: HoldRepeatLogic) {
        const arrow = root.part(name, pressedArrow === name ? ['pressed'] : undefined);
        const release = () => {
            repeater.stop();
            setPressedArrow(undefined);
        };
        return (
            <View style={arrow.view} hitSlop={4} aria-hidden onStartShouldSetResponder={() => bar.canScroll}
                  onResponderGrant={() => {
                      setPressedArrow(name);
                      repeater.start();
                  }}
                  onResponderRelease={release} onResponderTerminate={release}>
                <View style={arrow.part('glyph').view}/>
            </View>
        );
    }
}

/** The inline style that puts an adornment where `layOutAdornments` said, in a viewport of the
 *  given size. Its content runs along its edge, and shrinks to the room left there (a scroll bar
 *  has `flexShrink: 1`). */
function getAdornmentPlace(at: AdornmentPlacement, position: AdornmentPosition, view: Size): ViewStyle {
    const { fromX, x, fromY, y } = position;
    return {
        flexDirection: isOnTopOrBottom(at) ? 'row' : 'column',
        maxWidth: view.width ? Math.max(0, view.width - (fromX === 'center' ? 0 : x)) : undefined,
        maxHeight: view.height ? Math.max(0, view.height - (fromY === 'center' ? 0 : y)) : undefined,
        left: fromX === 'left' ? x : fromX === 'center' ? view.width / 2 + x : undefined,
        right: fromX === 'right' ? x : undefined,
        top: fromY === 'top' ? y : fromY === 'center' ? view.height / 2 + y : undefined,
        bottom: fromY === 'bottom' ? y : undefined,
    };
}
