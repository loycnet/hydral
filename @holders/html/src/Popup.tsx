import { reactive, useEffectIf, type FullPopupProps, type PopupAnchor } from '@holders/core/react';
import { useLayoutEffect, useRef } from 'react';

import { useOverlay } from './overlays.js';
import { placePopover, type AnchorRect } from './placePopover.js';
import { mergeRefs } from './refs.js';
import { useWidgetStyle } from './styling.js';

/** Content shown next to its anchor while `open` holds true, in the browser's top layer if the
 *  browser has the Popover API (otherwise as a `position: fixed` element). Its content is
 *  mounted only while it is open. */
export const Popup = reactive(function Popup(p: FullPopupProps) {
    return p.open.get() ? <OpenPopup {...p}/> : null;
});

function OpenPopup(p: FullPopupProps) {
    const ref = useRef<HTMLDivElement>(null);
    const root = useWidgetStyle('Popup', p);
    const isShown = useOverlay(ref, {
        show: showPopover,
        hide: hidePopover,
        close: () => p.open.set(false),
        closeOnPressOutside: () => getAnchorElement(p.anchor),
    });
    const place = () => placePopover(ref.current, getAnchorRect(p.anchor), { beside: p.beside });
    const latestPlace = useRef(place);
    useLayoutEffect(() => {
        latestPlace.current = place;
        if (isShown)
            place();
    });
    useEffectIf(isShown, () => {
        // The anchor may move when the page scrolls, but scrolling inside the popup moves nothing
        const placeIfOutside = (e: Event) => {
            if (!(e.target instanceof Node && ref.current?.contains(e.target)))
                latestPlace.current();
        };
        window.addEventListener('resize', placeIfOutside);
        window.addEventListener('scroll', placeIfOutside, true);
        return () => {
            window.removeEventListener('resize', placeIfOutside);
            window.removeEventListener('scroll', placeIfOutside, true);
        };
    }, []);
    return (
        <div {...p.htmlDiv} {...root} id={p.id} ref={mergeRefs(ref, p.htmlDiv?.ref)}
             popover={hasPopoverApi() ? 'manual' : undefined}>
            {isShown && p.children}
        </div>
    );
}

/** Measures an anchor, in window coordinates. Without an anchor, gives the top left corner. */
export function getAnchorRect(anchor: PopupAnchor | undefined): AnchorRect {
    const target = getAnchorTarget(anchor);
    const area = target && 'getBoundingClientRect' in target ? target.getBoundingClientRect() : target;
    const x = area?.x ?? 0, y = area?.y ?? 0;
    return { left: x, top: y, right: x + (area?.width ?? 0), bottom: y + (area?.height ?? 0) };
}

/** Gets the element that an anchor is or refers to, if any. */
function getAnchorElement(anchor: PopupAnchor | undefined): Element | undefined {
    const target = getAnchorTarget(anchor);
    return typeof Element !== 'undefined' && target instanceof Element ? target : undefined;
}

function getAnchorTarget(anchor: PopupAnchor | undefined) {
    return anchor && 'current' in anchor ? anchor.current : anchor;
}

/** Whether the browser has the Popover API, which shows popovers in the top layer, above
 *  everything else, including modal dialogs (jsdom lacks it). */
function hasPopoverApi(): boolean {
    return typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';
}

function showPopover(element: HTMLElement): void {
    if (hasPopoverApi())
        element.showPopover();
}

function hidePopover(element: HTMLElement): void {
    if (hasPopoverApi())
        element.hidePopover();
}
