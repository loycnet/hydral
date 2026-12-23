import { useEffect, useState, type EffectCallback } from 'react';

import type { Holder } from '../holders.js';

/** `s = useHeldState(x)` wraps React's `useState(x)` in a `Holder<S>` whose `s.set(x)` takes
 *  effect immediately, so `s.get() === x` right afterward.
 *
 *  In addition, if the state type S is a function type and you call `s.set(f)`, the state is
 *  set using `setState(() => f)` instead of `setState(f)` (as required by React, which would
 *  call the function it is given), and `s.get() === f` as usual.
 *
 *  @example
 *  ```tsx demo
 *  function UseHeldStateExample() {
 *      const count = useHeldState(0);
 *      return (
 *          <c.FlexRow>
 *              <m.Button onClick={() => count.set(count.get() + 1)}>Add one</m.Button>
 *              <m.Span>{`Count: ${count.get()}`}</m.Span>
 *          </c.FlexRow>
 *      );
 *  }
 *  ``` */
export function useHeldState<S>(initialState: S | (() => S)): Holder<S>;
export function useHeldState<S>(): Holder<S | undefined>;
export function useHeldState<S>(initialState?: S | (() => S)): Holder<S | undefined> {
    const [state, setState] = useState(initialState);
    return holdReactState(state, setState);
}

/** Returns `override` if it exists; otherwise, like `useHeldState`, holds React state. */
export function useHeldStateIfNotGivenBy<S>(override: Holder<S> | null | undefined, initialState: S | (() => S))
    : Holder<S>;
export function useHeldStateIfNotGivenBy<S>(override: Holder<S | undefined> | null | undefined)
    : Holder<S | undefined>;
export function useHeldStateIfNotGivenBy<S>(override: Holder<S | undefined> | null | undefined,
                                            initialState?: S | (() => S)): Holder<S | undefined> {
    const [state, setState] = useState(initialState);
    return override ?? holdReactState(state, setState);
}

/** Runs an effect only while `condition` is truthy. */
export function useEffectIf(condition: unknown, effect: EffectCallback, deps?: unknown[]): void {
    useEffect(condition ? effect : noEffect, deps && [...deps, !!condition]);
}

/** Returns `override` unless it is null or undefined. */
export function coalesce<T>(override: T | null | undefined, defaultValue: T): T {
    return override ?? defaultValue;
}

function holdReactState<S>(state: S, setState: (s: S | (() => S)) => void): Holder<S> {
    return {
        get() { return state; },
        set(s: S) {
            setState(typeof s === 'function' ? () => s : s);
            state = s;
        },
    };
}

function noEffect(): void {}

/** For a prop that takes a holder or an initial value, such as SplitPane's `size`: returns the
 *  holder, or else, like `useHeldState`, holds React state that starts with the given value. */
export function useHeldStateIfNotHolder<S>(holderOrInitial: Holder<S> | S): Holder<S> {
    // When the prop is a holder, the state is unused, so its initial value does not matter
    const override = isHolderOf(holderOrInitial) ? holderOrInitial : undefined;
    return useHeldStateIfNotGivenBy(override, () => holderOrInitial as S);
}

function isHolderOf<S>(value: Holder<S> | S): value is Holder<S> {
    return typeof value === 'object' && value !== null && 'get' in value && 'set' in value;
}
