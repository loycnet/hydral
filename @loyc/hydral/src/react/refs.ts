import type { Ref, RefObject } from 'react';

/** Combines a widget's internal ref with the app's ref to the same element. */
export function mergeRefs<E>(own: RefObject<E | null>, app: Ref<E> | undefined): (element: E | null) => void {
    return element => {
        own.current = element;
        if (typeof app === 'function') {
            const cleanup = app(element);
            if (cleanup)
                return () => {
                    own.current = null;
                    cleanup();
                };
        } else if (app)
            app.current = element;
    };
}
