import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

// What popups and modals have in common: they are shown in the browser's top layer while they
// are mounted, Escape closes the one opened last, and focus returns to where it was when they
// close. Popups also close when the user presses the mouse outside them.

/** How `useOverlay` shows, hides and closes an overlay. */
export interface OverlayOptions {
    /** Shows the element, e.g. with `showPopover()`. */
    show(element: HTMLElement): void;
    /** Hides the element before it is removed, e.g. so that a modal stops making the rest of
     *  the page inert, which would stop focus from returning there. */
    hide(element: HTMLElement): void;
    /** Asks the overlay's owner to close it (i.e. unmount it). */
    close(): void;
    /** Closes the overlay when the user presses the mouse outside it and outside this element.
     *  A function, because the anchor can change while the overlay is open. */
    closeOnPressOutside?(): Element | undefined;
}

interface OpenOverlay {
    /** The overlay's element, read when needed: MUI's portals mount it in a subsequent render. */
    ref: RefObject<HTMLElement | null>;
    options: RefObject<OverlayOptions>;
}

/** Open overlays, from the first opened to the last. */
const openOverlays: OpenOverlay[] = [];

/** Shows an overlay element while the calling component is mounted: calls `show` in a layout
 *  effect (if the element exists by then), lets Escape (and maybe pressing outside) close it, and
 *  on unmount calls `hide` and returns the focus to where it was if the focus was inside. Returns
 *  whether the element has been shown: render its content only then, since `autoFocus` fails in a
 *  hidden element. */
export function useOverlay(ref: RefObject<HTMLElement | null>, options: OverlayOptions): boolean {
    const [isShown, setShown] = useState(false);
    const latestOptions = useRef(options);
    useLayoutEffect(() => {
        latestOptions.current = options;
    });
    useLayoutEffect(() => {
        const previousFocus = document.activeElement;
        const overlay = { ref, options: latestOptions };
        if (ref.current)
            latestOptions.current.show(ref.current);
        addOverlay(overlay);
        setShown(true);
        return () => {
            const element = ref.current;
            const hadFocus = !!element?.contains(document.activeElement);
            removeOverlay(overlay);
            if (element)
                latestOptions.current.hide(element);
            if (hadFocus && previousFocus instanceof HTMLElement)
                previousFocus.focus();
        };
    }, []);
    return isShown;
}

function addOverlay(overlay: OpenOverlay): void {
    if (!openOverlays.length) {
        // React handles events at its root, before these listeners, so a widget inside an overlay
        // can use Escape first (and call preventDefault), as a TextBox does to revert its text.
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('mousedown', onMouseDown, true);
    }
    openOverlays.push(overlay);
}

function removeOverlay(overlay: OpenOverlay): void {
    openOverlays.splice(openOverlays.indexOf(overlay), 1);
    if (!openOverlays.length) {
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('mousedown', onMouseDown, true);
    }
}

/** Closes the overlay opened last, as Escape does. Call it for overlays whose own handling of
 *  Escape keeps the key from reaching the document, such as MUI's Dialog. */
export function closeLastOverlay(): void {
    openOverlays[openOverlays.length - 1]?.options.current.close();
}

function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && !e.defaultPrevented && openOverlays.length) {
        e.preventDefault(); // stops a modal dialog from closing itself, too
        closeLastOverlay();
    }
}

/** Closes the overlays that a mouse press is outside of, from the last opened, until one that
 *  the press is inside of, or that pressing outside does not close (such as a modal). Since
 *  nested popups are inside the elements of their parents, a press in a parent menu closes its
 *  submenu only. */
function onMouseDown(e: MouseEvent): void {
    const target = e.target instanceof Node ? e.target : null;
    for (let i = openOverlays.length - 1; i >= 0; i--) {
        const { ref, options } = openOverlays[i];
        const getAnchor = options.current.closeOnPressOutside;
        if (!getAnchor || ref.current?.contains(target) || getAnchor()?.contains(target))
            break;
        options.current.close();
    }
}
