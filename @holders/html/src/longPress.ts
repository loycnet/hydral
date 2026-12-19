import { longPressMs, tapSlop } from '@holders/core/react';

// Makes a long press of a touch a context menu request in every browser, as React Native's head
// does: Safari on iOS sends no `contextmenu` event for it. Browsers already send hover events
// (`pointerover`, `pointerenter`) when a finger touches an element, so unlike the React Native
// head, this one needs no hover for an unprevented long press.

let installed = false;

/** Listens to touches on the document, once. Called when the first widget renders. */
export function handleLongPressesOnce(): void {
    if (!installed && typeof window !== 'undefined') {
        installed = true;
        let press: { pointerId: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | undefined;
        let sentMenu = false, ignoreClick = false;
        const options = { capture: true, passive: true };
        window.addEventListener('pointerdown', e => {
            cancelPress();
            ignoreClick = sentMenu = false;
            if (e.pointerType === 'touch' && e.isPrimary && e.target) {
                const { target, pointerId, clientX: x, clientY: y } = e;
                press = {
                    pointerId, x, y,
                    timer: setTimeout(() => sendContextMenu(target, pointerId, x, y), longPressMs),
                };
            }
        }, options);
        window.addEventListener('pointermove', e => {
            if (press && e.isPrimary && Math.hypot(e.clientX - press.x, e.clientY - press.y) > tapSlop)
                cancelPress();
        }, options);
        window.addEventListener('pointerup', cancelPress, options);
        window.addEventListener('pointercancel', cancelPress, options);
        // The browser's own context menu event for this press, if it sends one, replaces ours or
        // follows it; and a long press is not a click.
        window.addEventListener('contextmenu', e => {
            if (sentMenu && e.isTrusted) {
                e.preventDefault();
                e.stopImmediatePropagation();
            } else if (press && e.isTrusted) {
                markAsTouch(e, press.pointerId);
                cancelPress();
                ignoreClick = true;
            }
        }, { capture: true });
        window.addEventListener('click', e => {
            if (ignoreClick && e.detail > 0) {
                ignoreClick = false;
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        }, { capture: true });

        function sendContextMenu(target: EventTarget, pointerId: number, clientX: number, clientY: number) {
            press = undefined;
            sentMenu = ignoreClick = true;
            const event = new MouseEvent('contextmenu', {
                bubbles: true, cancelable: true, composed: true, clientX, clientY, button: 2,
            });
            markAsTouch(event, pointerId);
            target.dispatchEvent(event);
        }
        /** Lets `addPointerFields` recover a long press's touch type and identifier from a MouseEvent. */
        function markAsTouch(event: MouseEvent, pointerId: number) {
            if (!('pointerType' in event && event.pointerType))
                Object.defineProperty(event, 'pointerType', { value: 'touch' });
            if (!('pointerId' in event))
                Object.defineProperty(event, 'pointerId', { value: pointerId });
        }
        function cancelPress() {
            if (press) {
                clearTimeout(press.timer);
                press = undefined;
            }
        }
    }
}
