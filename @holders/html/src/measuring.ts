import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react';

/** Measures the DOM after every render, and whenever one of the elements that `getObserved`
 *  returns changes size (where `ResizeObserver` exists; jsdom lacks it), and re-renders when the
 *  measurement changes. Returns the latest measurement (`initial` until the first), and a
 *  function that measures again, e.g. after a scroll event. */
export function useMeasurement<T>(measure: () => T, initial: T,
                                  getObserved: () => ReadonlyArray<Element | null | undefined>): [T, () => void] {
    const [value, setValue] = useState(initial);
    const latest = useRef({ measure, getObserved, value: initial });
    latest.current.measure = measure;
    latest.current.getObserved = getObserved;
    const [observer] = useState(() => typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update));
    const observed = useRef(new Set<Element>());
    useLayoutEffect(() => {
        update();
        if (observer) {
            const elements = new Set(latest.current.getObserved().filter(element => element != null));
            for (const element of observed.current) {
                if (!elements.has(element))
                    observer.unobserve(element);
            }
            for (const element of elements) {
                if (!observed.current.has(element))
                    observer.observe(element);
            }
            observed.current = elements;
        }
    });
    useEffect(() => () => {
        observer?.disconnect();
        observed.current = new Set();
    }, [observer]);
    return [value, update];

    // `latest` and `setValue` never change, so this works in any render's closure
    function update() {
        const next = latest.current.measure();
        if (JSON.stringify(next) !== JSON.stringify(latest.current.value)) {
            latest.current.value = next;
            setValue(next);
        }
    }
}

/** Sets a ref that came from props, which may be a function or an object. */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
    if (typeof ref === 'function')
        ref(value);
    else if (ref)
        ref.current = value;
}

/** Checks whether an element's CSS `direction` is right to left, as set by `dir="rtl"`. */
export function isRtl(element: Element): boolean {
    return getComputedStyle(element).direction === 'rtl';
}
