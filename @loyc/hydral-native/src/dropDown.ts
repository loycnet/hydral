import type { Holder } from '@loyc/hydral';
import type { StyleProperties } from '@loyc/hydral/css';
import type { EdgeRect } from '@loyc/hydral';
import { useHeldState } from '@loyc/hydral/react';
import { getDropDownRoom } from '@loyc/hydral/impl';
import { useState } from 'react';
import { Dimensions } from 'react-native';

// The drop-down list of a Select (a ComboBox lists its suggestions under itself instead): a
// `c.Popup` that counts as a `DropDown` for styling, at least as wide as the editor's control and
// no taller than the room under or above it, so that the list does not cover the control.

/** What `useDropDown` gives an editor with a drop-down list. */
export interface DropDownLogic {
    /** For the `open` prop of `c.Popup`. */
    open: Holder<boolean>;
    /** For the `style` prop of `c.Popup`: `extends: ['DropDown']` and the space around the control,
     *  measured when the drop-down opens. */
    style: StyleProperties | undefined;
    /** Opens the drop-down, measuring the room around the control. */
    show(): void;
}

/** Keeps the state of the drop-down of an editor whose control `measureControl` measures, in
 *  window coordinates (e.g. with `getEdgeRect`). */
export function useDropDown(measureControl: () => EdgeRect): DropDownLogic {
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
