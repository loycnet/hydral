import { useState } from 'react';

/** Tracks whether a Pressable is pressed, for the `pressed` state. */
export function usePressed() {
    const [pressed, setPressed] = useState(false);
    return [pressed, { onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) }] as const;
}
