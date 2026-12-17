import type { Holder } from '@holders/core';
import type { StyleProperties } from '@holders/core/css';
import { getDropDownRoom, useHeldState, type AnchorRect } from '@holders/core/react';
import { useState } from 'react';
import { Dimensions } from 'react-native';

// The drop-down list of a Select (a ComboBox lists its suggestions under itself instead): a
// `c.Popup` that counts as a `DropDown` (for the style sheet), at least as wide as the editor's control, and
// no taller than the room under (or above) the control, so that it does not cover the control.

/** What `useDropDown` gives an editor with a drop-down list. */
export interface DropDown {
    /** For the `open` prop of `c.Popup`. */
    open: Holder<boolean>;
    /** For the `style` prop of `c.Popup`: `extends: ['DropDown']`, and the room around the control,
     *  measured when the drop-down opens. */
    style: StyleProperties | undefined;
    /** Opens the drop-down, measuring the room around the control. */
    show(): void;
}

/** Keeps the state of the drop-down of an editor whose control `measureControl` measures, in
 *  window coordinates (e.g. with `getAnchorRect`). */
export function useDropDown(measureControl: () => AnchorRect): DropDown {
    const open = useHeldState(false);
    const [style, setStyle] = useState<StyleProperties>();
    return {
        open,
        style,
        show() {
            setStyle({ extends: ['DropDown'], ...getDropDownRoom(measureControl(), Dimensions.get('window')) });
            open.set(true);
        },
    };
}
