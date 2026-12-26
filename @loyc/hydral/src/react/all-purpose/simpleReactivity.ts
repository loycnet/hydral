import { useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Holder } from '../../holders/holders.js';
import type { ReactivityAdapter } from '../../holders/reactivity.js';
import type { AnyComponent } from './reactivity.js';

/** A lightweight, zero-dependency `ReactivityAdapter` that tracks `box()` reads: `reactive()`
 *  components re-render when a `box` (or a `makeReactiveState` field) they read while rendering
 *  changes, and `runInAction()` batches invalidations. Pass it to `initUi({ reactivity:
 *  simpleReactivityAdapter })` or `setReactivityAdapter(simpleReactivityAdapter)` when you
 *  want fine-grained reactivity without installing MobX. */
export const simpleReactivityAdapter: ReactivityAdapter = {
    observer: component => observeRenders(component),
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

/** The render being tracked, which records the cells it reads. */
let currentTracker: RenderTracker | undefined;
let batchDepth = 0;
let pendingInvalidations: Set<RenderTracker> | undefined;

/** The simple adapter's `observer`: renders `component` while tracking the cells it reads. */
function observeRenders<F extends (props: never) => unknown>(component: F): F {
    const render = component as AnyComponent;
    const Observed = (props: never) => {
        const [tracker] = useState(() => new RenderTracker());
        useSyncExternalStore(tracker.subscribe, tracker.getVersion, tracker.getVersion);
        return tracker.track(() => render(props));
    };
    Observed.displayName = (component as { displayName?: string }).displayName ?? component.name;
    // TypeScript cannot see that a component taking F's props is an F
    return Observed as unknown as F;
}

function flushInvalidations(): void {
    if (pendingInvalidations && pendingInvalidations.size > 0) {
        const trackers = [...pendingInvalidations];
        pendingInvalidations.clear();
        for (const tracker of trackers)
            tracker.invalidate();
    }
}

/** An observable cell tracked by `simpleReactivityAdapter`. */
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
                    (pendingInvalidations ??= new Set()).add(observer);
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
