import type { ElementEventProps } from '@loyc/hydral/react';
import type { MouseEventHandler } from 'react';

/** The context menu event props that need pointer fields in the HTML head. */
export type ContextMenuName = 'onContextMenu' | 'onContextMenuCapture';

/** React's mouse handlers after `addPointerFields` adapts the widget's pointer handlers. */
export type ContextMenuHandlers = { [K in ContextMenuName]?: MouseEventHandler };

/** Gives a widget's or shape's context menu handlers the pointer fields React's mouse event
 *  lacks: `pointerId`, `isPrimary` and `pointerType` ('touch' for a long press; see
 *  longPress.ts). */
export function addPointerFields<T extends Pick<ElementEventProps, ContextMenuName>>(events: T)
    : Omit<T, ContextMenuName> & ContextMenuHandlers {
    const { onContextMenu, onContextMenuCapture, ...rest } = events;
    return {
        ...rest,
        ...onContextMenu && { onContextMenu: wrap(onContextMenu) },
        ...onContextMenuCapture && { onContextMenuCapture: wrap(onContextMenuCapture) },
    };

    function wrap(handler: NonNullable<ElementEventProps['onContextMenu']>): MouseEventHandler {
        return e => {
            const native: Partial<PointerEvent> = e.nativeEvent;
            handler(defineFields(e, {
                pointerId: native.pointerId ?? 1, pointerType: native.pointerType || 'mouse',
                isPrimary: native.isPrimary ?? true,
            }));
        };
    }
}

/** Sets fields of an event. In Preact, it is the browser's own, whose fields cannot be assigned. */
function defineFields<E extends object, F extends object>(event: E, fields: F): E & F {
    for (const [name, value] of Object.entries(fields)) {
        if (Reflect.get(event, name) !== value)
            Object.defineProperty(event, name, { value, configurable: true, enumerable: true });
    }
    return event as E & F;
}
