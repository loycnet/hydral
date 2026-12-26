import type { HoldRepeatLogic } from '@loyc/hydral/impl';
import type { PointerEvent } from 'react';

/** Gets the pointer events that run a repeater (`useRepeatWhileHeld`) while the primary button is
 *  held on an element. Pressing it leaves the focus where it was, and it keeps the pointer while
 *  held, so that releasing it anywhere stops the repetition. */
export function getHoldEvents(repeater: HoldRepeatLogic, canStart = true) {
    return {
        onPointerDown(e: PointerEvent<Element>) {
            if (e.button === 0 && canStart) {
                e.preventDefault(); // keeps the focus where it was
                e.currentTarget.setPointerCapture(e.pointerId);
                repeater.start();
            }
        },
        onPointerUp: repeater.stop, onPointerCancel: repeater.stop, onLostPointerCapture: repeater.stop,
    };
}
