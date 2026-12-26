import {
    createElement, forwardRef, Fragment, useMemo, type FunctionComponent, type ReactNode, type Ref,
} from 'react';

import { getReactivityAdapter, type ReactivityAdapter } from '../../holders/reactivity.js';

/** Any function component, generic or not. */
export type AnyComponent = (props: never) => ReactNode;

/** Wraps a widget with the reactivity adapter's `observer`. The wrapping happens when the widget
 *  first renders, so widgets can be defined before the app installs its adapter. */
export function reactive<F extends AnyComponent>(component: F): F {
    const getObserver = makeObserver(component);
    const Reactive = (props: never) => createElement(getObserver(), props);
    Reactive.displayName = `reactive(${component.name})`;
    // TypeScript cannot see that a component taking F's props is an F
    return Reactive as unknown as F;
}

/** Like `reactive`, for a widget with a `ref` prop, which it gets as `forwardedRef`: React 18 and
 *  Preact 10 do not pass `ref` to function components, except through `forwardRef`. */
export function reactiveWithRef<P extends { ref?: Ref<R> }, R>(
    component: (props: P & { forwardedRef?: Ref<R> }) => ReactNode): (props: P) => ReactNode {
    const getObserver = makeObserver(component);
    const Reactive = forwardRef<R, P>((props, ref) =>
        createElement(getObserver(), { ...props as P, forwardedRef: ref }));
    Reactive.displayName = `reactive(${component.name})`;
    // TypeScript cannot see that P has the `ref` of the result's props
    return Reactive as unknown as (props: P) => ReactNode;
}

/** Makes a function that wraps a component with the current adapter's `observer`, once. */
function makeObserver<P>(component: (props: P) => ReactNode): () => FunctionComponent<P> {
    let wrapped: FunctionComponent<P> = component, wrappedBy: ReactivityAdapter | undefined;
    return () => {
        const adapter = getReactivityAdapter();
        if (wrappedBy !== adapter) {
            wrapped = adapter.observer(component);
            wrappedBy = adapter;
        }
        return wrapped;
    };
}

/** Calls its `children` function while rendering as a `reactive()` component, so that what the
 *  function reads is tracked even where the caller isn't, e.g. inside another library's item
 *  renderer. */
export const Observer = reactive(function Observer(p: { children: () => ReactNode }) {
    return createElement(Fragment, null, p.children());
});

/** Memoizes a computed value through the reactivity adapter. */
export function useComputed<T>(computation: () => T, deps: readonly unknown[] = []): { get(): T } {
    return useMemo(() => getReactivityAdapter().computed(computation), deps);
}
