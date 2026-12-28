/// <reference lib="dom" />
import { act, render, screen } from '@testing-library/react';
import { configure, observable, runInAction } from 'mobx';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { holdProp, holdTree } from '../../holders/holders.js';
import { mobxReactivityAdapter } from '../../mobx.js';
import {
    box, dummyReactivityAdapter, getReactivityAdapter, setReactivityAdapter, makeReactiveState,
    runInAction as runInAdapterAction,
} from '../../holders/reactivity.js';
import { getLanguage, setLanguage, setTranslators, t, type Translator } from '../../language/translation.js';
import { makeTranslator } from '../../language/translationMaps.js';
import { useHeldState } from '../all-purpose/hooks.js';
import { reactive } from '../all-purpose/reactivity.js';
import { simpleReactivityAdapter } from '../all-purpose/simpleReactivity.js';
import {
    composeHeads, e, initUi, isHtmlHead, m, s, setRegistryDefaults, useClipboard, type Editors,
} from './registry.js';

const defaultLanguage = getLanguage();

describe('T16 registry', () => {
    const saved = { e: { ...e }, s: { ...s } };
    afterEach(() => initUi({ heads: saved }));

    test('composeHeads defers setup, combines registries and gives later entries priority', () => {
        const calls: number[] = [];
        const first = () => 'first', last = () => 'last';
        const head = composeHeads(
            { e: { TextBox: first, NumberBox: first }, rendersHtml: true, setUp() { calls.push(1); } },
            { e: { TextBox: last }, rendersHtml: false, setUp() { calls.push(2); } },
        );
        expect(calls).toEqual([]);
        expect(head.e).toEqual({ TextBox: last, NumberBox: first });
        expect(head.rendersHtml).toBe(false);
        initUi({ heads: head });
        expect(calls).toEqual([1, 2]);
    });

    test('initUi replaces everything that earlier heads provided, but keeps defaults and other settings', () => {
        const Old = () => 'old', New = () => 'new', Default = () => 'default', { Link } = m;
        const clipboard = { writeText() {}, readText: async () => undefined };
        // Variables let TypeScript accept names that MiscComponents does not declare
        const oldWidgets = { Link: Old, Gauge: Old }, defaults: object = { Gauge: Default, Dial: Default };
        initUi({ heads: { e: { TextBox: Old }, m: oldWidgets, rendersHtml: true, clipboard } });
        setRegistryDefaults({ m: defaults });
        expect([Reflect.get(m, 'Gauge'), Reflect.get(m, 'Dial')]).toEqual([Old, Default]);
        initUi({ language: getLanguage() });
        expect([e.TextBox, isHtmlHead(), useClipboard()]).toEqual([Old, true, clipboard]);
        initUi({ heads: { e: { TextBox: New } } });
        expect([e.TextBox, m.Link, isHtmlHead()]).toEqual([New, Link, false]);
        expect(useClipboard()).not.toBe(clipboard);
        // The later head's clipboard wins, whichever way each head gives its own
        const other = { ...clipboard };
        initUi({ heads: [{ useClipboard: () => other }, { clipboard }] });
        expect(useClipboard()).toBe(clipboard);
        initUi({ heads: [{ clipboard }, { useClipboard: () => other }] });
        expect(useClipboard()).toBe(other);
        initUi({ heads: { e: { TextBox: New } } });
        expect([Reflect.get(m, 'Gauge'), Reflect.get(m, 'Dial')]).toEqual([Default, Default]);
    });

    test('initUi undoes what the setUp of a head did when it installs another', () => {
        const calls: string[] = [];
        const makeHead = (name: string) => ({ setUp() {
            calls.push(name);
            return () => void calls.push(`undo ${name}`);
        } });
        initUi({ heads: [makeHead('a'), {}, makeHead('b')] });
        initUi({ language: getLanguage() });
        expect(calls).toEqual(['a', 'b']);
        initUi({ heads: {} });
        initUi({ heads: {} });
        expect(calls).toEqual(['a', 'b', 'undo b', 'undo a']);
    });

    test('a head entry that nothing replaces disappears with its head', () => {
        const knob = { Link: () => 'link', Knob: () => 'knob' };
        initUi({ heads: { m: knob } });
        expect('Knob' in m).toBe(true);
        initUi({ heads: {} });
        expect('Knob' in m).toBe(false);
    });

    test('entries throw a clear error until a head is installed', () => {
        expect(() => m.Button({})).toThrow('m.Button is missing: call initUi({ heads })');
        expect(() => render(<s.Circle r={5}/>)).toThrow('s.Circle is missing: call initUi({ heads })');
    });

    test('an SVG component can replace a tag and only takes portable attributes', () => {
        initUi({ heads: [{ s: { Path: 'path' } }, { s: { Path: p => <span>{p.d}</span> } }] });
        render(<s.Path d="M2 3"/>);
        expect(screen.getByText('M2 3')).toBeTruthy();
        // @ts-expect-error Browser-only events must not leak through the tag name into shared JSX.
        <s.Path d="M2 3" onMouseEnter={() => {}}/>;
    });

    test('isHtmlHead follows the last head that says whether it renders HTML', () => {
        expect(isHtmlHead()).toBe(false);
        initUi({ heads: [{ rendersHtml: true }, { e: {} }] });
        expect(isHtmlHead()).toBe(true);
        initUi({ heads: [{ rendersHtml: false }] });
        expect(isHtmlHead()).toBe(false);
    });

    test('initUi merges heads in order, and installs the reactivity adapter, language and translators', () => {
        const first: Editors['CheckBox'] = () => 'first', second: Editors['CheckBox'] = () => 'second';
        const german: Translator = text => text === 'Cancel' ? 'Abbrechen' : undefined;
        const french: Translator = text => text === 'Cancel' ? 'Annuler' : text === 'Yes' ? 'Oui' : undefined;
        try {
            initUi({ heads: [{ e: { CheckBox: first, Switch: first } }, { e: { CheckBox: second } }],
                     reactivity: mobxReactivityAdapter, language: 'de', translators: [german, french] });
            expect([e.CheckBox, e.Switch, getReactivityAdapter(), getLanguage()])
                .toEqual([second, first, mobxReactivityAdapter, 'de']);
            expect([t('Cancel'), t('Yes'), t('No')]).toEqual(['Abbrechen', 'Oui', 'No']);
            // Settings left out stay as they were
            initUi({ heads: { e: { CheckBox: second, Switch: second } } });
            expect([e.Switch, getReactivityAdapter(), getLanguage(), t('Cancel')])
                .toEqual([second, mobxReactivityAdapter, 'de', 'Abbrechen']);
            initUi({ translators: [french] });
            expect([e.CheckBox, e.Switch, getReactivityAdapter(), t('Cancel')])
                .toEqual([second, second, mobxReactivityAdapter, 'Annuler']);
            initUi({ translators: [] });
            expect(t('Cancel')).toBe('Cancel');
        } finally {
            setReactivityAdapter(dummyReactivityAdapter);
            setLanguage(defaultLanguage);
            setTranslators();
        }
    });
});

describe('T21 reactivity', () => {
    afterEach(() => setReactivityAdapter(dummyReactivityAdapter));

    test('with the MobX adapter, holders of properties can be set outside an action', () => {
        const model = observable({ name: 'Ann', tank: { volume: 1 } }), warn = vi.spyOn(console, 'warn');
        configure({ enforceActions: 'always' });
        try {
            holdProp(model, 'name').set('Bob');
            expect(warn).toHaveBeenCalledTimes(1); // MobX's complaint about writes outside actions
            setReactivityAdapter(mobxReactivityAdapter);
            holdProp(model, 'name').set('Cid');
            holdTree(model).tank.volume.set(2);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(model).toEqual({ name: 'Cid', tank: { volume: 2 } });
        } finally {
            configure({ enforceActions: 'observed' });
            warn.mockRestore();
        }
    });

    test('dummyReactivityAdapter is the default and does not re-render when a box changes', () => {
        expect(getReactivityAdapter()).toBe(dummyReactivityAdapter);
        const value = box('before');
        const Show = reactive(function Show() { return <span>{value.get()}</span>; });
        render(<Show/>);
        act(() => value.set('after'));
        expect(value.get()).toBe('after');
        expect(screen.getByText('before')).toBeTruthy();
    });

    test('with the MobX adapter, a reactive widget re-renders when an observable it read changes', () => {
        setReactivityAdapter(mobxReactivityAdapter);
        const box = observable.box('before');
        const Show = reactive(function Show(p: { value: { get(): string } }) { return <span>{p.value.get()}</span>; });
        render(<Show value={box}/>);
        act(() => box.set('after'));
        expect(screen.getByText('after')).toBeTruthy();
    });

    test('a reactive widget that called t() re-renders when its translator reads a changed observable', () => {
        setReactivityAdapter(mobxReactivityAdapter);
        const language = observable.box('en');
        setTranslators((untranslated, values, key) =>
            makeTranslator({ Cancel: { de: 'Abbrechen' } }, language.get())(untranslated, values, key));
        try {
            const Show = reactive(function Show() { return <span>{t('Cancel')}</span>; });
            render(<Show/>);
            act(() => runInAction(() => language.set('de')));
            expect(screen.getByText('Abbrechen')).toBeTruthy();
        } finally {
            setTranslators();
        }
    });
});

describe('T22 simpleReactivityAdapter tracks boxes', () => {
    afterEach(() => setReactivityAdapter(dummyReactivityAdapter));

    test('a reactive widget re-renders when a box it read changes, and runInAction batches changes', () => {
        setReactivityAdapter(simpleReactivityAdapter);
        const state = makeReactiveState({ a: 1, b: 2 }), renders: string[] = [];
        const Show = reactive(function Show() {
            renders.push(`${state.a}+${state.b}`);
            return <span>{state.a + state.b}</span>;
        });
        render(<Show/>);
        act(() => { state.a = 10; });
        expect(screen.getByText('12')).toBeTruthy();
        act(() => runInAdapterAction(() => { state.a = 20; state.b = 30; }));
        expect(screen.getByText('50')).toBeTruthy();
        expect(renders).toEqual(['1+2', '10+2', '20+30']);
    });

    test('a widget stops re-rendering for a box it no longer reads', () => {
        setReactivityAdapter(simpleReactivityAdapter);
        const flag = box(true), other = box('x');
        let renders = 0;
        const Show = reactive(function Show() {
            renders++;
            return <span>{flag.get() ? other.get() : 'off'}</span>;
        });
        render(<Show/>);
        act(() => flag.set(false));
        const before = renders;
        act(() => other.set('y'));
        expect([screen.getByText('off') !== null, renders]).toEqual([true, before]);
    });

    test('the MobX adapter makes boxes that MobX observers track', () => {
        setReactivityAdapter(mobxReactivityAdapter);
        const value = box('mobx before');
        const Show = reactive(function Show() { return <span>{value.get()}</span>; });
        render(<Show/>);
        act(() => value.set('mobx after'));
        expect(screen.getByText('mobx after')).toBeTruthy();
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
