import type { PopupAnchor, PopupProps } from '@loyc/hydral/react';
import { useEffectIf } from '@loyc/hydral/react';
import { getEdgeRect } from '@loyc/hydral/impl';
import { useLayoutEffect, useRef, type RefObject } from 'react';

import { hidePopover, placePopover, showPopover } from '../basics/placePopover.js';
import { useOverlay } from './overlays.js';

/** Shows the element `ref` of an open popup, for heads that render popups with other elements:
 *  in the top layer (give the element `popover="manual"` when `hasPopoverApi()`), next to the
 *  anchor, following it when the page scrolls, and closing when the user presses Escape or the
 *  mouse outside it (see `useOverlay`). Returns whether it is shown: render the content only then. */
export function usePopup(p: Pick<PopupProps, 'open' | 'anchor' | 'beside'>, ref: RefObject<HTMLElement | null>)
    : boolean {
    const isShown = useOverlay(ref, {
        show: showPopover,
        hide: hidePopover,
        close: () => p.open.set(false),
        closeOnPressOutside: () => getAnchorElement(p.anchor),
    });
    const place = () => placePopover(ref.current, getEdgeRect(p.anchor), { beside: p.beside });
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
    return isShown;
}

/** Gets the element that an anchor is or refers to, if any. */
function getAnchorElement(anchor: PopupAnchor | undefined): Element | undefined {
    const target = getAnchorTarget(anchor);
    return typeof Element !== 'undefined' && target instanceof Element ? target : undefined;
}

function getAnchorTarget(anchor: PopupAnchor | undefined) {
    return anchor && 'current' in anchor ? anchor.current : anchor;
}
