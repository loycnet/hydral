import { computed, observable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';

import type { AnyComponent, ReactivityAdapter } from './react/reactivity.js';

/** Makes widgets re-render when MobX observables they read change. Install it at startup with
 *  `initUi({ reactivity: mobxReactivityAdapter })` or
 *  `installReactivityAdapter(mobxReactivityAdapter)` from `@holders/core/react`. */
export const mobxReactivityAdapter: ReactivityAdapter = {
    observer: <F extends AnyComponent>(component: F) => observeComponent(component),
    runInAction: fn => runInAction(fn),
    computed: fn => computed(fn),
    box: <T>(value: T) => {
        const cell = observable.box(value, { deep: false });
        return { get: () => cell.get(), set: (next: T) => runInAction(() => cell.set(next)) };
    },
};

function observeComponent<F extends AnyComponent>(component: F): F {
    // `observer` returns a component that takes F's props, but TypeScript cannot see that
    return observer<never>(component) as unknown as F;
}
