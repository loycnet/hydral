import { createElement } from 'react';

// React focuses an element with `autoFocus` when it mounts. Preact only sets the attribute, which
// browsers ignore after a page has loaded.

let installed = false;

/** In Preact, focuses each control that is added to the page with `autoFocus`, from now on. Called
 *  when the first widget renders. */
export function focusAddedControlsInPreactOnce(): void {
    if (!installed && typeof MutationObserver !== 'undefined') {
        installed = true;
        if (isPreact()) {
            // Preact adds an element again when it moves it
            const seen = new WeakSet<Element>();
            new MutationObserver(records => {
                for (const node of records.flatMap(record => [...record.addedNodes])) {
                    if (node instanceof Element) {
                        for (const element of [node, ...node.querySelectorAll('[autofocus]')])
                            focusIfNew(element);
                    }
                }
            }).observe(document, { childList: true, subtree: true });

            function focusIfNew(element: Element) {
                // Only Hydral's controls, whose first class starts with `h-`, not the app's
                if (element instanceof HTMLElement && element.matches('[autofocus][class^="h-"]')
                    && !seen.has(element)) {
                    seen.add(element);
                    element.focus();
                }
            }
        }
    }
}

/** Preact's elements have a `constructor` of their own, so that JSON cannot pass for one. */
function isPreact(): boolean {
    return Object.prototype.hasOwnProperty.call(createElement('i'), 'constructor');
}
