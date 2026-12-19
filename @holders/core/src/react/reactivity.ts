import { createElement, useMemo, type FunctionComponent, type ReactNode } from 'react';

/** Any function component, generic or not. */
export type AnyComponent = (props: never) => ReactNode;

/** Connects widgets to a reactivity library such as MobX, so that a widget re-renders when an
 *  observable value it read changes, even if its parent does not re-render. Install one once at
 *  startup with `installReactivityAdapter()` (or with the `reactivity` setting of `initUi()`);
 *  `@holders/core/mobx` provides one for MobX. */
export interface ReactivityAdapter {
    /** Makes a function component re-render when observable values it read change. */
    observer<F extends AnyComponent>(component: F): F;
    runInAction(fn: () => void): void;
    computed<T>(fn: () => T): { get(): T };
}

/** The adapter in effect until another is installed: no reactivity beyond React's own. */
export const plainReactivityAdapter: ReactivityAdapter = {
    observer: component => component,
    runInAction: fn => fn(),
    computed: fn => ({ get: fn }),
};

let adapter = plainReactivityAdapter;

/** Installs the reactivity adapter used by `reactive()`, `runInAction()`, and `useComputed()`.
 *  Call once at startup, before rendering: changing the adapter after a `reactive()` widget has
 *  rendered replaces the wrapped component and resets its subtree's state. */
export function installReactivityAdapter(next: ReactivityAdapter): void {
    adapter = next;
}

export function getReactivityAdapter(): ReactivityAdapter {
    return adapter;
}

/** Wraps a widget with the reactivity adapter's `observer`. The wrapping happens when the widget
 *  first renders, so widgets can be defined before the app installs its adapter. */
export function reactive<F extends AnyComponent>(component: F): F {
    let wrapped: FunctionComponent<never> = component, wrappedBy: ReactivityAdapter | undefined;
    const Reactive = (props: never) => {
        if (wrappedBy !== adapter) {
            wrapped = adapter.observer(component);
            wrappedBy = adapter;
        }
        return createElement(wrapped, props);
    };
    Reactive.displayName = `reactive(${component.name})`;
    // TypeScript cannot see that a component taking F's props is an F
    return Reactive as unknown as F;
}

export function runInAction(fn: () => void): void {
    adapter.runInAction(fn);
}

/** Memoizes a computed value through the reactivity adapter. */
export function useComputed<T>(computation: () => T, deps: readonly unknown[] = []): { get(): T } {
    return useMemo(() => adapter.computed(computation), deps);
}
