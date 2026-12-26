import type { PointOrRect } from '@loyc/hydral';
import type { PopupAnchor } from '@loyc/hydral/react';
import { getEdgeRect, placePopup } from '@loyc/hydral/impl';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { CellHeight, CellWidth, HostNode } from '../../host/nodes.js';
import { useTuiSession } from '../../host/session.js';

// What popups, menus, InfoTip bubbles and dialogs share: they are layers (host boxes drawn above
// the page), registered with the session so that Escape closes the one opened last and a press
// outside closes popups, and placed next to their anchors with the core's `placePopup`.

export interface OverlayOptions {
    /** Asks the overlay's owner to close it (unmount it). */
    close(): void;
    /** Closes the overlay when the user presses the mouse outside it and outside the node this
     *  returns (its anchor). A function, because the anchor can change while the overlay is open. */
    closeOnPressOutside?(): HostNode | null | undefined;
}

/** Registers an overlay with the session while the calling component is mounted. When it closes,
 *  the focus returns to where it was when it opened (when the calling component first rendered,
 *  before content inside took the focus with `autoFocus`), if the focus was inside it. */
export function useOverlay(ref: RefObject<HostNode | null>, options: OverlayOptions): void {
    const { session } = useTuiSession();
    const [previousFocus] = useState(() => session.focused);
    const latest = useRef(options);
    useLayoutEffect(() => {
        latest.current = options;
    });
    useLayoutEffect(() => session.openOverlay({
        getNode: () => ref.current,
        close: () => latest.current.close(),
        closeOnPressOutside: options.closeOnPressOutside && (() => latest.current.closeOnPressOutside?.()),
        previousFocus,
    }), [session]);
}

/** Places a layer next to its anchor, once the layer has been measured: returns the layer's
 *  position (in layout pixels, for its style), and a `maxHeight` if the placement limits it, and
 *  the `onLayout` that measures it. Without an anchor, the layer goes to the top left corner. The
 *  layer follows its anchor when a layout moves it, as when the page scrolls. */
export function usePlacement(anchor: PopupAnchor | undefined, beside?: boolean) {
    const { session, columns, rows } = useTuiSession();
    const [size, setSize] = useState<{ width: number; height: number }>();
    const anchorRect = getEdgeRect(anchor);
    const [, setAnchorKey] = useState('');
    useLayoutEffect(() => session.watchLayout(() => {
        const { left, top, right, bottom } = getEdgeRect(anchor);
        setAnchorKey(`${left},${top},${right},${bottom}`);
    }), [session, anchor]);
    const placement = size
        ? placePopup(anchorRect, size, { width: columns * CellWidth, height: rows * CellHeight }, { margin: 0, beside })
        : { left: anchorRect.left, top: anchorRect.bottom, maxHeight: undefined };
    return {
        style: { position: 'absolute', left: placement.left, top: placement.top,
                 ...placement.maxHeight !== undefined && { maxHeight: placement.maxHeight } },
        onLayout(area: Required<PointOrRect>) {
            if (area.width !== size?.width || area.height !== size?.height)
                setSize({ width: area.width, height: area.height });
        },
    } as const;
}

/** Gets the host node that an anchor is, or refers to, if any. */
export function getAnchorNode(anchor: PopupAnchor | undefined): HostNode | undefined {
    const target = anchor && 'current' in anchor ? anchor.current : anchor;
    return target instanceof HostNode ? target : undefined;
}
