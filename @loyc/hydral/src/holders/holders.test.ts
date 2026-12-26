import { describe, expect, expectTypeOf, test, vi } from 'vitest';

import { Unit } from '../all-purpose/units.js';
import {
    hold, holdProp, holdProps, holdTree, holdValue, holdWithUnit, mapHolder, type Holder, type ReadOnlyHolder,
} from './holders.js';
import { dummyReactivityAdapter, setReactivityAdapter } from './reactivity.js';

describe('holders', () => {
    test('mapHolder preserves names, live reads, method receivers and read-only bindings', () => {
        const ratio = holdProp({ ratio: 0.25 }, 'ratio');
        const percent = mapHolder(ratio, n => n * 100, n => n / 100);
        expect([percent.$name, percent.get()]).toEqual(['ratio', 25]);
        percent.set(50);
        expect(ratio.get()).toBe(0.5);
        const label = mapHolder(percent, n => n + '%');
        ratio.set(0.75);
        expect([label.get(), label.set]).toEqual(['75%', undefined]);
        expect(mapHolder(hold(3), String, Number).set).toBeUndefined();
    });

    test('holdValue keeps what set() receives', () => {
        const held = holdValue(1);
        held.set(2);
        expect(held.get()).toBe(2);
    });

    test('holdProp reads and writes a property of its model', () => {
        const model = { name: 'Ann' };
        const held = holdProp(model, 'name');
        held.set('Bob');
        expect([held.get(), model.name]).toEqual(['Bob', 'Bob']);
    });

    test('Holder is assignable to ReadOnlyHolder and forbids detached set() calls at compile time', () => {
        const held: Holder<number> = holdValue(3);
        const readOrWrite: ReadOnlyHolder<number> = held;
        readOrWrite.set?.(4);
        expect(held.get()).toBe(4);
        const detachedSet = held.set;
        // @ts-expect-error Holder.set requires its holder as `this`
        const callDetached = () => detachedSet(5);
        expect(callDetached).toThrow();
    });

    test('Regression_2026_12_HoldReturnsCallableGet', () => {
        expect(hold(5).get()).toBe(5);
    });

    test('T22: holders made from properties are named after them, with an optional prefix', () => {
        const model = { pumpSize: 3, pipeLength: 10 };
        expect(holdProp(model, 'pumpSize').$name).toBe('pumpSize');
        const held = holdProps(model, ['pumpSize', 'pipeLength'], { prefix: 'hydraulics.' });
        expect([held.pumpSize.$name, held.pipeLength.$name]).toEqual(['hydraulics.pumpSize', 'hydraulics.pipeLength']);
        expect(holdTree(model, { prefix: 'h.' }).pipeLength.$name).toBe('h.pipeLength');
    });

    test('T22: HoldOptions works like the positional arguments, and overrides them', () => {
        const model = { x: 1 }, log: unknown[] = [], counter = { count: 0 };
        // Logs the model's value during the calls: the old one, then the new one
        function onChanging(this: { count: number }, newValue: number) {
            log.push([model.x, newValue, ++this.count]);
        }
        function onChanged(this: { count: number }, newValue: number, oldValue: number, attr: string) {
            log.push([model.x, newValue, oldValue, attr, this.count]);
        }
        const options = { onChanging, onChanged, handlerThis: counter, prefix: 'p.' };
        const holders = [
            holdProp(model, 'x', options),
            holdProp(model, 'x', onChanging, onChanged, undefined, counter),
            holdProps(model, ['x'], options).x,
            holdProps(model, ['x'], onChanging, onChanged, undefined, counter).x,
            holdProp(model, 'x', { prefix: 'p.', onChanging }, onChanged, undefined, counter),
            holdProp(model, 'x', options, () => { throw new Error('overridden'); }, undefined, { count: 9 }),
        ];
        holders.forEach((held, i) => {
            const x = i + 2;
            held.set(x);
            expect(log.splice(0)).toEqual([[x - 1, x, i + 1], [x, x, x - 1, 'x', i + 1]]);
        });
        expect(holders.map(held => held.$name)).toEqual(['p.x', 'x', 'p.x', 'x', 'p.x', 'p.x']);
        // By default, `this` is the model
        holdProp(model, 'x', function() {
            expectTypeOf(this).toEqualTypeOf<{ x: number }>();
            log.push(this);
        }).set(0);
        expect(log.pop()).toBe(model);
    });

    test('onChanging can replace or refuse a value, and onChanged is called only after a change', () => {
        const model = { x: 1, inner: { x: 1 } };
        const onChanging = (value: unknown) => {
            if (value === 13)
                throw new Error('Unlucky');
            return Math.round(Number(value));
        };
        const onChanged = vi.fn();
        for (const [name, held] of Object.entries({
            value: holdValue(1, onChanging, onChanged), x: holdProp(model, 'x', onChanging, onChanged),
            'inner.x': holdTree(model, { onChanging, onChanged }).inner.x,
        })) {
            held.set(1.2);
            expect(() => held.set(13)).toThrow('Unlucky');
            expect([held.get(), onChanged.mock.calls.length]).toEqual([1, 0]);
            held.set(2.2);
            expect([held.get(), onChanged.mock.calls.splice(0)]).toEqual([2, [[2, 1, name]]]);
        }
    });

    test('onChanged gets the value that the setter of the model stored, if it changed', () => {
        const model = { stored: 1, get x() { return this.stored; }, set x(value) { this.stored = Math.round(value); } };
        const onChanged = vi.fn(), held = holdProp(model, 'x', { onChanged });
        held.set(1.2);
        held.set(2.2);
        expect(onChanged.mock.calls).toEqual([[2, 1, 'x']]);
    });

    test('the handlers of holdValue get the holder as `this`, unless handlerThis is given', () => {
        const log: unknown[] = [], context = { name: 'context' };
        const held = holdValue(1, function() { log.push(this); }, function() { log.push(this.get()); });
        held.set(2);
        holdValue(1, undefined, function() { log.push(this.name); }, context).set(2);
        expect(log).toEqual([held, 2, 'context']);
        // @ts-expect-error: the handler needs a handlerThis with a `name`
        holdValue(1, undefined, function(this: { name: string }) { log.push(this.name); });
        // The handlers can widen the type of the value
        expectTypeOf(holdValue(null, (next: string | null) => next)).toEqualTypeOf<Holder<string | null>>();
    });

    test('holdTree creates cached recursive holders with dotted $names and nested .name properties', async () => {
        const tank = {
            name: 'Tank 7',
            hydraulics: { name: 'Main loop', pumpSize: 12 },
            optional: undefined as { count: number } | undefined,
        };
        const log: Array<[unknown, unknown, string]> = [];
        const t = holdTree(tank, {
            prefix: 'site.',
            onChanging(next, prev, path) { log.push([next, prev, path]); },
        });
        expect('get' in t).toBe(false);
        expect('get' in t.hydraulics && 'set' in t.hydraulics).toBe(true);
        // Nested object has both its own `$name` and a child `.name` holder without collision
        expect([t.name.$name, t.hydraulics.$name, t.hydraulics.name.$name, t.hydraulics.pumpSize.$name])
            .toEqual(['site.name', 'site.hydraulics', 'site.hydraulics.name', 'site.hydraulics.pumpSize']);
        expect([t.name.get(), t.hydraulics.name.get(), t.hydraulics.pumpSize.get()])
            .toEqual(['Tank 7', 'Main loop', 12]);
        // Proxies are cached per path for stable object identity
        expect(t.hydraulics).toBe(t.hydraulics);
        expect(t.hydraulics.pumpSize).toBe(t.hydraulics.pumpSize);

        // Mutations update the model, fire onChanging with dotted path, and survive parent replacement
        t.hydraulics.pumpSize.set(20);
        expect([tank.hydraulics.pumpSize, log]).toEqual([20, [[20, 12, 'hydraulics.pumpSize']]]);
        t.hydraulics.set({ name: 'Aux loop', pumpSize: 5 });
        expect([t.hydraulics.name.get(), t.hydraulics.pumpSize.get()]).toEqual(['Aux loop', 5]);

        // Nullable/optional intermediate objects read as undefined and throw clearly on set
        expect(t.optional.count.get()).toBeUndefined();
        expect(() => t.optional.count.set(3)).toThrow(/optional\.count/);
        t.optional.set({ count: 3 });
        expect(t.optional.count.get()).toBe(3);

        // Spread and await work cleanly (not treated as thenables)
        expect(Object.keys({ ...t })).toEqual(['name', 'hydraulics', 'optional']);
        expect(await Promise.resolve(t)).toBe(t);
        expect(await Promise.resolve(t.hydraulics)).toBe(t.hydraulics);
    });

    test('holdTree reads nothing from the model until a holder is used, and can wrap a node of another tree', () => {
        let reads = 0;
        const model = { get inner() { reads++; return { count: 1 }; } };
        const held = holdTree(model), { count } = held.inner;
        expect(reads).toBe(0);
        expect([count.get(), reads]).toEqual([1, 1]);
        const nested = holdTree(holdTree({ inner: { count: 5 } }).inner);
        expect([nested.count.get().get(), nested.count.$name]).toEqual([5, 'count']);
    });

    test('get and set of a holdTree node can be detached, and set can be replaced', () => {
        const model = { count: 1 }, { count } = holdTree(model);
        const { get, set } = count;
        set.call(count, 2);
        expect([get(), model.count]).toEqual([2, 2]);
        const replaced = vi.fn();
        count.set = replaced;
        count.set(3);
        expect([replaced.mock.calls, model.count]).toEqual([[[3]], 2]);
        expect(Reflect.set(count, 'parent', undefined)).toBe(false);
    });

    test('a write that the model refuses throws', () => {
        const frozen = Object.freeze<{ count: number }>({ count: 1 }), onChanging = vi.fn();
        expect(() => holdProp(frozen, 'count').set(2)).toThrow(TypeError);
        expect(() => holdTree(frozen).count.set(2)).toThrow(TypeError);
        const { nested } = holdTree({ nested: 'text' as string | { count: number } }, { onChanging });
        expect(() => Reflect.get(nested, 'count').set(2)).toThrow("Cannot set 'nested.count': parent object is text");
        expect(onChanging).not.toHaveBeenCalled();
    });

    test('holdProp, holdProps and holdTree write in an action of the adapter, unless runInAction is false', () => {
        const model = { count: 0, inner: { count: 0 } }, log: string[] = [];
        const onChanging = () => { log.push('change'); };
        const makeHolders = (runInAction?: boolean) => [
            holdProp(model, 'count', { onChanging, runInAction }),
            holdProp(model, 'count', onChanging, undefined, runInAction),
            holdProps(model, ['count'], { onChanging, runInAction }).count,
            holdProps(model, ['count'], onChanging, undefined, runInAction).count,
            holdTree(model, { onChanging, runInAction }).inner.count,
        ];
        setReactivityAdapter({
            ...dummyReactivityAdapter,
            runInAction(write) { log.push('start'); write(); log.push('end'); },
        });
        try {
            for (const [runInAction, expected] of [
                [undefined, ['start', 'change', 'end']], [true, ['start', 'change', 'end']], [false, ['change']],
            ] as const) {
                const holders = makeHolders(runInAction);
                holders.forEach((held, i) => held.set(i + 1));
                expect(model).toEqual({ count: 4, inner: { count: 5 } });
                expect(log.splice(0)).toEqual(holders.flatMap(() => expected));
            }
        } finally {
            setReactivityAdapter(dummyReactivityAdapter);
        }
    });

    test('Regression_2026_12_TreeReflection: reflects model children at the root and nested nodes', () => {
        const key = Symbol('key');
        const model = { name: 'Tank', nested: { count: 1, [key]: 2 }, [key]: 3 };
        const held = holdTree(model);
        expect('name' in held).toBe(true);
        expect('count' in held.nested).toBe(true);
        expect('missing' in held.nested).toBe(false);
        expect([held[key].get(), held.nested[key].get()]).toEqual([3, 2]);
        expect(Reflect.ownKeys({ ...held })).toEqual(['name', 'nested', key]);
        expect(Reflect.ownKeys({ ...held.nested })).toEqual(['count', key]);
        expect(Object.getOwnPropertyDescriptor(held.nested, 'count')?.value).toBe(held.nested.count);
        model.nested = { count: 4, [key]: 5 };
        expect(held.nested[key].get()).toBe(5);
    });

    test('Regression_2026_12_TreeNames: exposes own Object.prototype names and reserves only nested holder names',
        async () => {
            const model = { get: 1, set: 2, $name: 3, toString: 'text', then: 4,
                nested: { get: 5, set: 6, $name: 7, toString: 'nested', then: 8 } };
            const held = holdTree(model);
            expect([held.get.get(), held.set.get(), held.$name.get(), held.toString.get(), held.then.get()])
                .toEqual([1, 2, 3, 'text', 4]);
            expect([held.nested.toString.get(), held.nested.then.get(), held.nested.$name])
                .toEqual(['nested', 8, 'nested']);
            expectTypeOf(held.nested.get).toEqualTypeOf<() => typeof model.nested>();
            expectTypeOf(held.nested.$name).toEqualTypeOf<string | undefined>();
            expect(held.nested.get()).toBe(model.nested);
            expect(await Promise.resolve(held)).toBe(held);
            expect(await Promise.resolve(held.nested)).toBe(held.nested);
            expect(String(holdTree({ nested: {} }).nested)).toBe('[object Object]');
        });

    test('Regression_2026_12_TreeOptionalTypes: descendants include undefined when an ancestor is absent', () => {
        const held = holdTree({ optional: undefined as { count: number } | undefined,
            nullable: null as { child: { count: number } } | null, values: [1, 2], date: new Date() });
        expectTypeOf(held.optional.count.get()).toEqualTypeOf<number | undefined>();
        expectTypeOf(held.optional.count.set).parameter(0).toEqualTypeOf<number>();
        expectTypeOf(held.nullable.child.count.get()).toEqualTypeOf<number | undefined>();
        expectTypeOf(held.values).not.toHaveProperty('length');
        expectTypeOf(held.date).not.toHaveProperty('getTime');
        expect(held.nullable.child.count.get()).toBeUndefined();
    });

    test('Regression_2026_12_TreeMissingParent: rejects unchanged writes through a missing parent', () => {
        const held = holdTree({ missing: undefined as { value: undefined } | undefined });
        expect(() => held.missing.value.set(undefined)).toThrow(/missing\.value/);
    });

    test('Regression_2026_12_TreePrototype: exposes properties declared on model prototypes', async () => {
        const key = Symbol('key');
        class Model {
            get [key]() { return 1; }
            then() { return 2; }
            toString() { return 'model'; }
        }
        const held = holdTree(new Model());
        expect(held[key].get()).toBe(1);
        expect(held.then.get()()).toBe(2);
        expect(held.toString.get()()).toBe('model');
        expect(await Promise.resolve(held)).toBe(held);
    });

    test('Regression_2026_12_TreeWrite: follows a parent that onChanging replaced', () => {
        const model = { nested: { count: 1 } };
        const log: unknown[] = [];
        const held = holdTree(model, {
            prefix: 'site.', handlerThis: log,
            onChanging(...args) {
                this.push([...args, model.nested.count]);
                model.nested = { count: 5 };
                return 4;
            },
            onChanged(...args) {
                this.push([...args, model.nested.count]);
            },
        });
        held.nested.count.set(2);
        expect(log).toEqual([[2, 1, 'nested.count', 1], [4, 5, 'nested.count', 4]]);
        expect(held.nested.count.$name).toBe('site.nested.count');
    });
});

describe('holdWithUnit', () => {
    const fahrenheit = new Unit('°F', 1.8, { offset: 32 });

    test('holdWithUnit preserves null and undefined in both directions', () => {
        const base = holdValue<number | null | undefined>(null);
        const shown = holdWithUnit(base, fahrenheit);
        expect(shown.get()).toBeNull();
        shown.set(undefined);
        expect([base.get(), shown.get()]).toEqual([undefined, undefined]);
        shown.set(32);
        expect(base.get()).toBe(0);
        shown.set(null);
        expect(base.get()).toBeNull();
    });

    test('holdWithUnit gets and sets in the unit', () => {
        const base = holdValue(100);
        const shown = holdWithUnit(base, fahrenheit);
        expect(shown.get()).toBe(212);
        shown.set(32);
        expect(base.get()).toBe(0);
    });
});
