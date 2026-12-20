import { createElement, Fragment, useMemo, useState, useSyncExternalStore, type FunctionComponent, type ReactNode }
    from 'react';

import type { Holder } from '../holders.js';

/** Any function component, generic or not. */
export type AnyComponent = (props: never) => ReactNode;

/** Connects widgets to a reactivity library such as MobX, so that a widget re-renders when an
 *  observable value it read changes, even if its parent does not re-render. Install one once at
 *  startup with `installReactivityAdapter()` (or with the `reactivity` setting of `initUi()`);
 *  `@holders/core/mobx` provides one for MobX. Without one, `plainReactivityAdapter` tracks the
 *  boxes (`box()`) that components read. */
export interface ReactivityAdapter {
    /** Makes a function component re-render when observable values it read change. */
    observer<F extends AnyComponent>(component: F): F;
    runInAction(fn: () => void): void;
    computed<T>(fn: () => T): { get(): T };
    /** Makes an observable cell holding `value` (compared by identity, not deeply). */
    box<T>(value: T): Holder<T>;
}

/** The adapter in effect until another is installed. It needs no library: `reactive()`
 *  components re-render when a `box` they read while rendering changes. */
export const plainReactivityAdapter: ReactivityAdapter = {
    observer: <F extends AnyComponent>(component: F) => observeRenders(component),
    runInAction: fn => {
        batchDepth += 1;
        try {
            fn();
        } finally {
            batchDepth -= 1;
            if (batchDepth === 0)
                flushInvalidations();
        }
    },
    computed: fn => ({ get: fn }),
    box: value => new Cell(value),
};

let adapter = plainReactivityAdapter;

/** Installs the reactivity adapter used by `reactive()`, `runInAction()`, `box()` and
 *  `useComputed()`. Call once at startup, before rendering or making state with `box()`: state
 *  keeps the adapter it was made with, and changing the adapter after a `reactive()` widget has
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
 *  readers. Only the fields present in `initial` are reactive, so give optional ones explicitly
 *  (e.g. `{ activeId: undefined as string | undefined }`). Values are compared by identity, so
 *  replace arrays and objects rather than changing them in place. */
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

/** The render being tracked, which records the cells it reads. */
let currentTracker: RenderTracker | undefined;
let batchDepth = 0;
const pendingInvalidations = new Set<RenderTracker>();

/** The plain adapter's observable cell. */
class Cell<T> implements Holder<T> {
    private readonly observers = new Set<RenderTracker>();

    constructor(private value: T) {}

    get(): T {
        if (currentTracker) {
            this.observers.add(currentTracker);
            currentTracker.dependencies.add(this);
        }
        return this.value;
    }

    set(value: T): void {
        if (!Object.is(value, this.value)) {
            this.value = value;
            for (const observer of [...this.observers]) {
                if (batchDepth > 0)
                    pendingInvalidations.add(observer);
                else
                    observer.invalidate();
            }
        }
    }

    removeObserver(observer: RenderTracker): void {
        this.observers.delete(observer);
    }
}

/** Records the cells that one component reads while it renders, and tells React to render it
 *  again when one of them changes. */
class RenderTracker {
    readonly dependencies = new Set<Cell<unknown>>();
    private version = 0;
    private onChange: (() => void) | undefined;

    readonly subscribe = (onChange: () => void) => {
        this.onChange = onChange;
        return () => {
            // Dependencies stay until a microtask finds it unsubscribed, as StrictMode subscribes
            // again without rendering again; once unmounted, its cells stop referring to it
            this.onChange = undefined;
            void Promise.resolve().then(() => {
                if (!this.onChange)
                    this.detach();
            });
        };
    };

    readonly getVersion = () => this.version;

    track<T>(render: () => T): T {
        this.detach();
        const previous = currentTracker;
        currentTracker = this;
        try {
            return render();
        } finally {
            currentTracker = previous;
        }
    }

    invalidate(): void {
        this.version += 1;
        if (this.onChange)
            this.onChange();
        else // Unmounted, or not mounted yet: the new version makes React render it again on mount
            this.detach();
    }

    private detach(): void {
        for (const cell of this.dependencies)
            cell.removeObserver(this);
        this.dependencies.clear();
    }
}

function flushInvalidations(): void {
    const trackers = [...pendingInvalidations];
    pendingInvalidations.clear();
    for (const tracker of trackers)
        tracker.invalidate();
}

/** The plain adapter's `observer`: renders `component` while tracking the cells it reads. */
function observeRenders<F extends AnyComponent>(component: F): F {
    const render: (props: never) => ReactNode = component;
    const Observed = (props: never) => {
        const [tracker] = useState(() => new RenderTracker());
        useSyncExternalStore(tracker.subscribe, tracker.getVersion, tracker.getVersion);
        return tracker.track(() => render(props));
    };
    Observed.displayName = (component as { displayName?: string }).displayName ?? component.name;
    // TypeScript cannot see that a component taking F's props is an F
    return Observed as unknown as F;
}
