import type { Holder } from '@holders/core';
import type { StyleProperties } from '@holders/core/css';
import { getDropDownRoom, getStyleExtending, useHeldState, type PopupAnchor } from '@holders/core/react';
import { useState, type RefObject } from 'react';

import { cellHeight, type HostNode } from '../host/nodes.js';
import { useTuiSession } from '../host/session.js';

// What a Select's drop-down list and a ComboBox's list of suggestions have in common, as in the
// HTML head: a `c.Popup` (whose style extends `DropDown`) under the editor's frame (or above it),
// at least as wide as the frame, and no taller than the room on that side of the frame.

/** What `useDropDown` gives an editor with a drop-down list. */
export interface DropDown {
    /** For the `open` prop of `c.Popup`. */
    open: Holder<boolean>;
    /** For the `anchor` prop of `c.Popup`: the frame around the editor's control. */
    anchor: PopupAnchor;
    /** For the `style` prop of `c.Popup`: `extends: ['DropDown']`, and the room around the frame,
     *  measured when it opens. */
    style: StyleProperties;
    /** Opens the drop-down, measuring the room around the frame. */
    show(): void;
}

/** Keeps the state of the drop-down of an editor whose control is `control`, a child of the
 *  Field's frame. */
export function useDropDown(control: RefObject<HostNode | null>): DropDown {
    const open = useHeldState(false);
    const { rows } = useTuiSession();
    const [room, setRoom] = useState<{ maxHeight: number; minWidth: number }>();
    const getFrame = () => control.current?.parent ?? control.current;
    return {
        open,
        anchor: { get current() { return getFrame() ?? null; } },
        style: getStyleExtending('DropDown', room),
        show() {
            const frame = getFrame();
            if (frame)
                setRoom(getDropDownRoom(frame.getBoundingClientRect(), { height: rows * cellHeight }, 0));
            open.set(true);
        },
    };
}
