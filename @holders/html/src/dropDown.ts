import type { Holder } from '@holders/core';
import { useHeldState, type PopupAnchor } from '@holders/core/react';
import { useEffect, useState, type RefObject } from 'react';

// What a Select's drop-down list and a ComboBox's list of suggestions have in common: a `c.Popup`
// under the editor's frame (or above it), at least as wide as the frame, and no taller than the
// room on that side of the frame, so that it does not cover the frame.

/** The gap between a popup and its anchor, and the space it keeps from the window's edges, as in
 *  `placePopover`. */
const gap = 4, margin = 8;

/** A drop-down goes above its field if the room below is less than this, and less than above. */
const minDropDownHeight = 150;

/** What `useDropDown` gives an editor with a drop-down list. */
export interface DropDown {
    /** For the `open` prop of `c.Popup`. */
    open: Holder<boolean>;
    /** For the `anchor` prop of `c.Popup`: the frame around the editor's control. */
    anchor: PopupAnchor;
    /** For the `style` prop of `c.Popup`: the room around the frame, updated while open. */
    style: { maxHeight?: number; minWidth?: number };
    /** Opens the drop-down, measuring the room around the frame. */
    show(): void;
}

/** Keeps the state of the drop-down of an editor whose control is `control`. */
export function useDropDown(control: RefObject<HTMLElement | null>): DropDown {
    const open = useHeldState(false);
    const isOpen = open.get();
    const [style, setStyle] = useState<DropDown['style']>({});
    const getFrame = () => control.current?.closest('.h-frame') ?? control.current;
    useEffect(() => {
        if (isOpen) {
            window.addEventListener('scroll', measure, true);
            window.addEventListener('resize', measure);
            return () => {
                window.removeEventListener('scroll', measure, true);
                window.removeEventListener('resize', measure);
            };
        }
    }, [isOpen]);
    return {
        open,
        anchor: { get current() { return getFrame(); } },
        style,
        show() {
            measure();
            open.set(true);
        },
    };

    function measure(): void {
        const frame = getFrame();
        if (frame) {
            const rect = frame.getBoundingClientRect();
            const below = window.innerHeight - rect.bottom - gap - margin, above = rect.top - gap - margin;
            const isBelow = below >= minDropDownHeight || below >= above;
            const maxHeight = Math.max(0, isBelow ? below : above), minWidth = rect.width;
            setStyle(previous => previous.maxHeight === maxHeight && previous.minWidth === minWidth
                ? previous : { maxHeight, minWidth });
        }
    }
}
