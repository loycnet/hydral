// Stands in for @testing-library/react when the tests run with Preact (see vitest.compat.config.ts).
import {
    act, fireEvent as firePreactEvent, render as renderPreact, renderHook as renderPreactHook,
} from '@testing-library/preact';

export * from '@testing-library/preact';

/** Unmounts in `act`, as @testing-library/react does, since Preact 11 cleans up effects later. */
export const render: typeof renderPreact = (...args) => unmountInAct(renderPreact(...args));
export const renderHook: typeof renderPreactHook = (...args) => unmountInAct(renderPreactHook(...args));

function unmountInAct<R extends { unmount(): unknown }>(result: R): R {
    return { ...result, unmount: () => act(() => void result.unmount()) };
}

/** Fires the events that a browser would send for a user's action, as @testing-library/react does:
 *  `input` for typing, the events of focus that bubble, `mouseenter` and `mouseleave` for the
 *  elements around the pointer's too, and no clicks on disabled buttons. */
export const fireEvent: typeof firePreactEvent = Object.assign(
    (...args: Parameters<typeof firePreactEvent>) => firePreactEvent(...args), firePreactEvent, {
        change: (element: Element, init?: object) =>
            element.matches('select, [type=checkbox], [type=radio]') ? firePreactEvent.change(element, init)
                : firePreactEvent.input(element, init),
        focus(element: Element, init?: object) {
            firePreactEvent.focusIn(element, init);
            return firePreactEvent.focus(element, init);
        },
        blur(element: Element, init?: object) {
            firePreactEvent.focusOut(element, init);
            return firePreactEvent.blur(element, init);
        },
        mouseEnter: (element: Element, init?: object) => fireOnAncestors('mouseEnter', element, init),
        mouseLeave: (element: Element, init?: object) => fireOnAncestors('mouseLeave', element, init),
        click: (element: Element, init?: object) =>
            element.closest('button:disabled') ? false : firePreactEvent.click(element, init),
    });

function fireOnAncestors(type: 'mouseEnter' | 'mouseLeave', element: Element, init?: object): boolean {
    for (let e: Element | null = element; e; e = e.parentElement)
        firePreactEvent[type](e, init);
    return true;
}
