import { useRef, useState } from 'react';

import type { DraggableProps } from '../contracts/layoutContracts.js';

// Head-neutral behavior of a Draggable. A head forwards pointer positions and keys to the
// functions that `useDragging` returns.

/** What `useDragging` gives a draggable widget. */
export interface DragLogic {
    /** Whether a drag is in progress: the pointer has moved enough, and the drag has not ended. */
    isDragging: boolean;
    /** States for styling: `'horizontal'` or `'vertical'` if only `xValue` or only `yValue` is
     *  given, and `'dragging'` during a drag. */
    states: string[];
    /** Starts following the pointer, at a position in pixels, when its button goes down. If the
     *  numeric holders derive from another value, `restoreValues` restores that value exactly on
     *  cancellation instead of setting the holders to their starting values. */
    start(x: number, y: number, restoreValues?: () => void): void;
    /** Changes the values as the pointer moves, once it has moved enough. */
    move(x: number, y: number): void;
    /** Ends a drag when the button is released, calling `onStopDrag`, or `onClick` if the
     *  pointer did not move enough to drag. Does nothing unless `start` was called. */
    stop(): void;
    /** Handles a key, named as in `KeyboardEvent.key`: Escape cancels a drag, restoring the
     *  values, and with `keyStep`, arrow keys move by that many pixels. Returns true if the key
     *  was used, in which case the head should prevent its default action. */
    onKey(key: string): boolean;
}

interface DragState {
    /** Where the pointer went down. */
    x: number;
    y: number;
    /** The values when the pointer went down. */
    xValue: number;
    yValue: number;
    movedEnough: boolean;
    restoreValues?: () => void;
}

/** Dragging: while the pointer's button is down, sets `xValue` to its value at the start plus
 *  the distance moved times `xPerPixel`, and likewise `yValue`. The functions it returns read
 *  the latest props, so a head may keep them across renders, e.g. in an event listener. */
export function useDragging(p: DraggableProps): DragLogic {
    const [isDragging, setIsDragging] = useState(false);
    const props = useRef(p);
    props.current = p;
    const drag = useRef<DragState | undefined>(undefined);
    return {
        isDragging,
        states: [...p.xValue && !p.yValue ? ['horizontal'] : [], ...p.yValue && !p.xValue ? ['vertical'] : [],
                 ...isDragging ? ['dragging'] : []],
        start(x: number, y: number, restoreValues?: () => void) {
            const q = props.current;
            drag.current = {
                x, y, xValue: q.xValue?.get() ?? 0, yValue: q.yValue?.get() ?? 0, movedEnough: false, restoreValues,
            };
        },
        move(x: number, y: number) {
            const d = drag.current, q = props.current;
            if (d) {
                const dx = x - d.x, dy = y - d.y;
                if (!d.movedEnough && (!q.hasMovedEnough || q.hasMovedEnough(dx, dy))) {
                    d.movedEnough = true;
                    setIsDragging(true);
                    q.onStartDrag?.();
                }
                if (d.movedEnough)
                    setValues(d.xValue + dx * readScale(q.xPerPixel), d.yValue + dy * readScale(q.yPerPixel));
            }
        },
        stop() {
            end(false);
        },
        onKey(key: string) {
            const q = props.current;
            if (key === 'Escape') {
                const isDragActive = !!drag.current;
                end(true);
                return isDragActive;
            }
            const step = q.keyStep ?? 0;
            const [dx, dy] = step ? arrowDirections[key] ?? [0, 0] : [0, 0];
            if (dx && q.xValue)
                q.xValue.set(q.xValue.get() + dx * step * readScale(q.xPerPixel));
            if (dy && q.yValue)
                q.yValue.set(q.yValue.get() + dy * step * readScale(q.yPerPixel));
            return !!(dx && q.xValue || dy && q.yValue);
        },
    };

    function end(cancelled: boolean) {
        const d = drag.current, q = props.current;
        if (d) {
            drag.current = undefined;
            if (d.movedEnough) {
                if (cancelled) {
                    if (d.restoreValues)
                        d.restoreValues();
                    else
                        setValues(d.xValue, d.yValue);
                }
                setIsDragging(false);
                q.onStopDrag?.(cancelled);
            } else if (!cancelled) {
                q.onClick?.();
            }
        }
    }
    // Calls `set` as a method, since holders may rely on `this`
    function setValues(x: number, y: number) {
        props.current.xValue?.set(x);
        props.current.yValue?.set(y);
    }
}

const arrowDirections: Partial<Record<string, [number, number]>> = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function readScale(scale: number | (() => number) | undefined): number {
    return typeof scale === 'function' ? scale() : scale ?? 1;
}
