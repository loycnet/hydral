import type { PopupAnchor } from './contracts.js';

// Head-neutral geometry of popups: where a popup goes next to its anchor, in window coordinates.
// Adapted from agentic-react-chat (src/widgets/place-popover.ts).

/** The rectangle that a popup is placed next to, in window coordinates, such as a DOMRect. */
export interface AnchorRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** Options for `placePopup`. */
export interface PlacePopupOptions {
    /** Space kept between the popup and the window's edges (default: 8). */
    margin?: number;
    /** Places the popup beside the anchor (right, or else left) instead of under or above it,
     *  falling back to under or above if it fits on neither side, with a `maxHeight` that keeps
     *  it clear of the anchor. */
    beside?: boolean;
}

/** Where `placePopup` puts a popup: its top left corner, in window coordinates, and the height
 *  it must not exceed (its content scrolls), if any. */
export interface PopupPlacement {
    left: number;
    top: number;
    maxHeight?: number;
}

/** Gap between a popup and its anchor. */
const GAP = 4;

/** Measures an anchor, in window coordinates. Without an anchor, gives the top left corner. */
export function getAnchorRect(anchor: PopupAnchor | undefined): AnchorRect {
    const target = anchor && 'current' in anchor ? anchor.current : anchor;
    const area = target && 'getBoundingClientRect' in target ? target.getBoundingClientRect() : target;
    const x = area?.x ?? 0, y = area?.y ?? 0;
    return { left: x, top: y, right: x + (area?.width ?? 0), bottom: y + (area?.height ?? 0) };
}

/** Places a popup of the given size under `anchor`, or above it if it does not fit below, keeping
 *  it inside the window; or beside `anchor` without covering it if `options.beside`. */
export function placePopup(anchor: AnchorRect, size: { width: number; height: number },
                           window: { width: number; height: number }, options: PlacePopupOptions = {})
    : PopupPlacement {
    const margin = options.margin ?? 8;
    const { width, height } = size;
    const rightSide = anchor.right + GAP;
    const leftSide = anchor.left - GAP - width;
    const sideLeft = rightSide + width + margin <= window.width ? rightSide
        : leftSide >= margin ? leftSide
        : undefined;
    if (options.beside && sideLeft !== undefined) {
        return { left: sideLeft, top: Math.max(margin, Math.min(anchor.top, window.height - height - margin)) };
    } else {
        const left = Math.max(margin, Math.min(anchor.left, window.width - width - margin));
        const below = anchor.bottom + GAP;
        const fitsBelow = below + height + margin <= window.height;
        if (options.beside) {
            const belowSpace = Math.max(0, window.height - below - margin);
            const aboveSpace = Math.max(0, anchor.top - GAP - margin);
            const useBelow = fitsBelow || (height > aboveSpace && belowSpace >= aboveSpace);
            const maxHeight = useBelow ? belowSpace : aboveSpace;
            return { left, top: useBelow ? below : Math.max(margin, anchor.top - Math.min(height, maxHeight) - GAP),
                     maxHeight };
        } else {
            // When it fits neither below nor above (e.g. under an anchor that a soft keyboard has
            // covered), it stays inside the window, covering the anchor
            const above = Math.min(anchor.top - height - GAP, window.height - height - margin);
            return { left, top: fitsBelow ? below : Math.max(margin, above) };
        }
    }
}

/** A drop-down goes above its field if the room below is less than this, and less than above. */
const minDropDownHeight = 150;

/** Measures the room for the drop-down list of a field such as a Select: under the field (or above
 *  it, if there is less than 150 pixels below and more room above), so that the list does not
 *  cover the field, and at least as wide as the field. */
export function getDropDownRoom(field: AnchorRect, window: { height: number }, margin = 8)
    : { maxHeight: number; minWidth: number } {
    const below = window.height - field.bottom - GAP - margin, above = field.top - GAP - margin;
    const isBelow = below >= minDropDownHeight || below >= above;
    return { maxHeight: Math.max(0, isBelow ? below : above), minWidth: field.right - field.left };
}
