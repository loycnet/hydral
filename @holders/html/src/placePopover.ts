import { placePopup, type AnchorRect, type PlacePopupOptions } from '@holders/core/react';

export type { AnchorRect, PlacePopupOptions as PlacePopoverOptions } from '@holders/core/react';

/** Places a `position: fixed` popover next to `anchor` as `placePopup` says. Call it from the
 *  popover's `ref` callback. */
export function placePopover(popover: HTMLElement | null, anchor: AnchorRect, options: PlacePopupOptions = {})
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
