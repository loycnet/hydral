import type { Holder } from './holders.js';

/** Connects Hydral to a reactivity library such as MobX, so that a widget re-renders when an
 *  observable value it read changes, even if its parent does not re-render, and holders write to
 *  the model in an action. Install one once at startup with `setReactivityAdapter()` (or with
 *  the `reactivity` setting of `initUi()`): `@loyc/hydral/mobx` provides `mobxReactivityAdapter`,
 *  and `@loyc/hydral/react` provides `simpleReactivityAdapter` for zero-dependency box tracking.
 *  Until one is installed, `dummyReactivityAdapter` is in effect. */
export interface ReactivityAdapter {
    /** Makes a function component re-render when observable values it read change. */
    observer<F extends (props: never) => unknown>(component: F): F;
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
    // Not `holdValue`, which would put the code for its handlers in every app
    box: value => ({ get: () => value, set: newValue => { value = newValue; } }),
};

let adapter = dummyReactivityAdapter;

/** Installs the reactivity adapter used by `reactive()`, `runInAction()`, `box()`, `useComputed()`
 *  and the `set()` of holders of properties. Call once at startup, before rendering or making state
 *  with `box()`: state keeps the adapter it was made with, and changing the adapter after a
 *  `reactive()` widget has rendered replaces the wrapped component and resets its subtree's state. */
export function setReactivityAdapter(next: ReactivityAdapter): void {
    adapter = next;
}

export function getReactivityAdapter(): ReactivityAdapter {
    return adapter;
}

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
