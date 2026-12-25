import {
    createElement, forwardRef, Fragment, useMemo, type FunctionComponent, type ReactNode, type Ref,
} from 'react';

import { holdValue, setWriteRunner, type Holder } from '../holders.js';

/** Any function component, generic or not. */
export type AnyComponent = (props: never) => ReactNode;

/** Connects widgets to a reactivity library such as MobX, so that a widget re-renders when an
 *  observable value it read changes, even if its parent does not re-render. Install one once at
 *  startup with `installReactivityAdapter()` (or with the `reactivity` setting of `initUi()`):
 *  `@loyc/hydral/mobx` provides `mobxReactivityAdapter`, and `@loyc/hydral/react` provides
 *  `simpleReactivityAdapter` for zero-dependency box tracking. Until one is installed,
 *  `dummyReactivityAdapter` is in effect. */
export interface ReactivityAdapter {
    /** Makes a function component re-render when observable values it read change. */
    observer<F extends AnyComponent>(component: F): F;
    runInAction(fn: () => void): void;
    computed<T>(fn: () => T): { get(): T };
    /** Makes an observable cell holding `value` (compared by identity, not deeply). */
    box<T>(value: T): Holder<T>;
}

/** The adapter in effect until another is installed: no reactivity beyond React's own. */
export const dummyReactivityAdapter: ReactivityAdapter = {
    observer: component => component,
    runInAction: fn => fn(),
    computed: fn => ({ get: fn }),
    box: value => holdValue(value),
};

let adapter = dummyReactivityAdapter;

/** Installs the reactivity adapter used by `reactive()`, `runInAction()`, `box()`, `useComputed()`
 *  and the `set()` of holders of properties (see `setWriteRunner`). Call once at startup, before
 *  rendering or making state with `box()`: state keeps the adapter it was made with, and changing the adapter after a `reactive()` widget has
 *  rendered replaces the wrapped component and resets its subtree's state. */
export function installReactivityAdapter(next: ReactivityAdapter): void {
    adapter = next;
    setWriteRunner(write => next.runInAction(write));
}

export function getReactivityAdapter(): ReactivityAdapter {
    return adapter;
}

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

/** Runs `fn` inside the adapter's `runInAction`, so observers see all of its changes at once. */
export function runInAction(fn: () => void): void {
    adapter.runInAction(fn);
}

/** Makes an observable cell with the installed adapter (`ReactivityAdapter.box`). */
export function box<T>(value: T): Holder<T> {
    return adapter.box(value);
}

/** Makes an object with the fields of `initial`, each backed by its own `box`, so that reading a
 *  field in a `reactive()` component subscribes it to that field and assigning one re-renders its
 *  readers (when a tracking adapter such as `simpleReactivityAdapter` or `mobxReactivityAdapter`
 *  is installed). Only the fields present in `initial` are reactive, so give optional ones
 *  explicitly (e.g. `{ activeId: undefined as string | undefined }`). Values are compared by
 *  identity, so replace arrays and objects rather than changing them in place. */
export function makeReactiveState<T extends object>(initial: T): T {
    const state = {} as T;
    for (const key of Object.keys(initial) as (keyof T)[]) {
        const cell = adapter.box(initial[key]);
        Object.defineProperty(state, key, {
            get: () => cell.get(),
            set: (value: T[keyof T]) => cell.set(value),
            enumerable: true,
        });
    }
    return state;
}

/** Memoizes a computed value through the reactivity adapter. */
export function useComputed<T>(computation: () => T, deps: readonly unknown[] = []): { get(): T } {
    return useMemo(() => adapter.computed(computation), deps);
}
