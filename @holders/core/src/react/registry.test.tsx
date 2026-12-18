/// <reference lib="dom" />
import { act, render, screen } from '@testing-library/react';
import { observable } from 'mobx';
import { afterEach, describe, expect, test } from 'vitest';

import { mobxReactivityAdapter } from '../mobx.js';
import { useHeldState } from './hooks.js';
import {
    getReactivityAdapter, installReactivityAdapter, plainReactivityAdapter, reactive,
} from './reactivity.js';
import { e, installHead, m, type Editors } from './registry.js';

describe('T16 registry', () => {
    const saved = { ...e };
    afterEach(() => installHead({ e: saved }));

    test('entries throw a clear error until a head is installed', () => {
        expect(() => m.Button({})).toThrow(/m\.Button is missing: call installHead\(\)/);
    });

    test('later heads replace entries of earlier ones, and an optional adapter installs reactivity', () => {
        const first: Editors['CheckBox'] = () => 'first', second: Editors['CheckBox'] = () => 'second';
        try {
            installHead({ e: { CheckBox: first, Switch: first } }, { e: { CheckBox: second } }, mobxReactivityAdapter);
            expect([e.CheckBox, e.Switch, getReactivityAdapter()]).toEqual([second, first, mobxReactivityAdapter]);
        } finally {
            installReactivityAdapter(plainReactivityAdapter);
        }
    });
});

describe('T21 reactivity', () => {
    afterEach(() => installReactivityAdapter(plainReactivityAdapter));

    test('with the MobX adapter, a reactive widget re-renders when an observable it read changes', () => {
        installReactivityAdapter(mobxReactivityAdapter);
        const box = observable.box('before');
        const Show = reactive(function Show(p: { value: { get(): string } }) { return <span>{p.value.get()}</span>; });
        render(<Show value={box}/>);
        act(() => box.set('after'));
        expect(screen.getByText('after')).toBeTruthy();
    });
});

describe('useHeldState', () => {
    test('set() takes effect immediately and re-renders', () => {
        let seen: number[] = [];
        function Counter() {
            const count = useHeldState(0);
            seen.push(count.get());
            return <button onClick={() => { count.set(count.get() + 1); seen.push(count.get()); }}>+</button>;
        }
        render(<Counter/>);
        act(() => screen.getByText('+').click());
        expect(seen).toEqual([0, 1, 1]);
    });
});
