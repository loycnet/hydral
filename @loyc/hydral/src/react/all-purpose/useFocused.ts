import { useState } from 'react';

/** Tracks whether a node or one of its descendants has the focus (its `focus` state). */
export function useFocused() {
    const [focused, setFocused] = useState(false);
    return [focused, { onFocus: () => setFocused(true), onBlur: () => setFocused(false) }] as const;
}
