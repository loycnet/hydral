import type { EdgeRect } from '@loyc/hydral';
import { placePopup, type PlacePopupOptions } from '@loyc/hydral/impl';

export type { EdgeRect } from '@loyc/hydral';
export type { PlacePopupOptions as PlacePopoverOptions } from '@loyc/hydral/impl';

/** Places a `position: fixed` popover next to `anchor` as `placePopup` says. Call it from the
 *  popover's `ref` callback. */
export function placePopover(popover: HTMLElement | null, anchor: EdgeRect, options: PlacePopupOptions = {})
    : void {
    if (popover) {
        // Measures the popover's natural height, without a limit set by an earlier placement
        if (options.beside)
            popover.style.maxHeight = '';
        const window = { width: globalThis.innerWidth, height: globalThis.innerHeight };
        const placement = placePopup(anchor, { width: popover.offsetWidth, height: popover.offsetHeight }, window,
                                     options);
        popover.style.left = `${placement.left}px`;
        popover.style.top = `${placement.top}px`;
        if (placement.maxHeight !== undefined) {
            popover.style.boxSizing = 'border-box';
            popover.style.maxHeight = `${placement.maxHeight}px`;
            popover.style.overflowY = 'auto';
        }
    }
}

/** Whether the browser has the Popover API, which shows popovers in the top layer, above
 *  everything else, including modal dialogs and transformed/clipped containers (jsdom lacks it). */
export function hasPopoverApi(): boolean {
    return typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';
}

/** Shows `element` in the browser's top layer when the Popover API is available. */
export function showPopover(element: HTMLElement): void {
    if (hasPopoverApi()) {
        element.showPopover();
    }
}

/** Hides `element` from the browser's top layer when the Popover API is available. */
export function hidePopover(element: HTMLElement): void {
    if (hasPopoverApi()) {
        element.hidePopover();
    }
}
