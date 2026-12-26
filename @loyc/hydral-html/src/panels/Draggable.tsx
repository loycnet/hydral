import { type DraggableProps, reactive } from '@loyc/hydral/react';
import { useDragging } from '@loyc/hydral/impl';
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

import { draggableCss } from '../css/defaultCss.js';
import { installCss, mergeProps, useWidgetStyle } from '../css/styling.js';

/** A `<div>` that the pointer drags to change `xValue` and `yValue`. It captures the pointer
 *  while its button is down, and Escape cancels a drag, restoring the values. Its states are
 *  `dragging` during a drag, and `horizontal` or `vertical` if it has only an `xValue` or only a
 *  `yValue`. With `keyStep`, it is focusable and arrow keys move it. Adapted from
 *  agentic-react-chat's Draggable. */
export const Draggable = reactive(function Draggable(p: DraggableProps) {
    const dragging = useDragging(p);
    const pointer = useRef<{ element: HTMLDivElement; id: number } | undefined>(undefined);
    const removeEscapeListener = useRef<() => void>(undefined);
    useEffect(() => () => removeEscapeListener.current?.(), []);
    installCss(draggableCss);
    const root = useWidgetStyle('Draggable', p, dragging.states, ['onClick']);
    const html = p.htmlDiv;
    return (
        <div tabIndex={p.keyStep === undefined ? undefined : 0} {...mergeProps(html, root, {
                 onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
                     if (e.button === 0 && !pointer.current)
                         startDrag(e);
                 },
                 onPointerMove: (e: PointerEvent) => {
                     if (e.pointerId === pointer.current?.id)
                         dragging.move(e.clientX, e.clientY);
                 },
                 onPointerUp: (e: PointerEvent) => {
                     if (e.pointerId === pointer.current?.id)
                         stopDrag();
                 },
                 onPointerCancel: (e: PointerEvent) => {
                     if (e.pointerId === pointer.current?.id)
                         stopDrag(true);
                 },
                 onLostPointerCapture: (e: PointerEvent) => {
                     if (e.pointerId === pointer.current?.id)
                         stopDrag(true);
                 },
                 onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                     if (dragging.onKey(e.key))
                         e.preventDefault();
                 },
             })} id={p.id} style={html?.style ? { ...html.style, ...root.style } : root.style}>
            {p.children}
        </div>
    );

    function startDrag(e: PointerEvent<HTMLDivElement>) {
        e.preventDefault(); // stops text selection
        e.currentTarget.focus({ preventScroll: true }); // does nothing unless it is focusable
        pointer.current = { element: e.currentTarget, id: e.pointerId };
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
            // Synthetic events, as in tests, may lack an active pointer
        }
        dragging.start(e.clientX, e.clientY);
        // Escape works even if the Draggable cannot have the keyboard focus. The listener captures
        // the event, so that Escape cancels the drag before closing, say, a dialog.
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape' && dragging.onKey(event.key)) {
                event.preventDefault();
                event.stopPropagation();
                stopDrag();
            }
        };
        removeEscapeListener.current?.();
        document.addEventListener('keydown', onKeyDown, true);
        removeEscapeListener.current = () => document.removeEventListener('keydown', onKeyDown, true);
    }
    function stopDrag(cancelled = false) {
        removeEscapeListener.current?.();
        removeEscapeListener.current = undefined;
        if (cancelled)
            dragging.onKey('Escape');
        else
            dragging.stop();
        const captured = pointer.current;
        pointer.current = undefined;
        if (captured?.element.hasPointerCapture?.(captured.id))
            captured.element.releasePointerCapture(captured.id);
    }
});
