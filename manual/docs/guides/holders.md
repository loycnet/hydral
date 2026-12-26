# Holders

A `Holder<T>` bundles a getter and a setter into a single object so parent and child components
exchange two-way bindings without threading separate `value` and `onChange` props through every
layer.

```ts
export type Holder<T, TSet = T> = {
  get: () => T;
  set: (this: { get(): unknown }, newValue: TSet) => void;
  readonly $name?: string;
};
```

- **`ReadOnlyHolder<T, TSet = T>`** makes `set` optional. Passing a holder without `set` to any Hydral
  editor automatically makes that editor read-only.
- **`$name`** identifies the held property (such as `'name'` or `'hydraulics.pumpSize'`) so editors
  can look up validation messages in `IssuesContext`.
- **Call `set` as a method:** call `holder.set(v)`, not a detached `const { set } = holder; set(v)`.

## Creating holders

Holders and their helper functions come from `@loyc/hydral` and do not depend on React, so models,
tests and server code can use them too. `@loyc/hydral/react` adds hooks that wrap React state.

### React component state (`@loyc/hydral/react`)

- **`useHeldState(initial)`** wraps `React.useState(initial)` in a `Holder<S>` whose `set()`
  updates `get()` immediately (so reading `h.get()` on the next line returns the new value) and
  safely stores function values without React invoking them as updater callbacks.
- **`useHeldStateIfMissing(override, initial)`** returns `override` when supplied, or local
  `useHeldState` otherwise — handy for components that accept an optional controlled holder.
- **`useHeldStateIfNotHolder(holderOrInitial)`** accepts either a `Holder<S>` or an initial value
  `S`, as `c.SplitPane` does for pane sizes and `c.Expander` does for `open`.

```tsx
import { c, e, useHeldState } from '@loyc/hydral/react';

function ThresholdEditor() {
  const limit = useHeldState(10);
  return (
    <c.FlexCol gap={8}>
      <e.Slider label="Limit" value={limit} min={1} max={20} step={1}/>
      <e.NumberBox label="Exact value" value={limit} min={1} max={20}/>
    </c.FlexCol>
  );
}
```

### Model objects (`@loyc/hydral`)

- **`hold(value)`** creates a trivial read-only `ReadOnlyHolder<T>`.
- **`holdValue(initialValue, onChanging?, delayedWrite?, onChangingThis?)`** creates a mutable
  standalone `Holder<T>` (not reactive on its own; see [Reactivity](validation-units-reactivity.md#reactivity)
  for `box()`).
- **`holdProp(model, attr, options?)`** and **`holdProps(model, propNames, options?)`** wrap properties
  of a model object and set each holder's `$name` to the property name, prefixed by `options.prefix`
  when given. `HoldOptions` also supports `onChanging`, `delayedWrite` and `runInAction`. Instead of an
  options object, you can pass the callback and the other options by position, as in
  `holdProp(model, 'name', onChanging, true)`, which saves making the object. The `onChanging` callback
  can normalize a write by returning a replacement value or reject it by throwing an `Error`.
  Set `delayedWrite: true` whenever `onChanging` may
  throw to reject a value — by default, Hydral assigns the new value to `model` before calling
  `onChanging`.
  You need not call `set()` in a MobX action, since `mobxReactivityAdapter` runs each write in one (see
  [Reactivity](validation-units-reactivity.md#reactivity)). If the model is not reactive, you can pass
  `runInAction: false` to skip that and save time.
- **`mapHolder(holder, read, write?)`** adapts a binding in both directions, for example
  `mapHolder(ratio, n => n * 100, n => n / 100)`. Omit the inverse for a read-only view.
- **`holdWithUnit(holder, unit)`** adapts a numeric holder between a base unit stored in
  the model and a display `Unit` (see [Units](validation-units-reactivity.md#units-and-numbers)).

```ts
import { holdProps } from '@loyc/hydral';

const tank = { name: 'Tank 7', volume: 1.5 };
const h = holdProps(tank, ['name', 'volume'], {
  prefix: 'primary.',
  delayedWrite: true,
  onChanging(next, _old, attr) {
    if (attr === 'name' && typeof next === 'string' && !next.trim())
      throw new Error('Name cannot be blank');
  },
});
// h.name.$name === 'primary.name'
```

## A form with validation

For a few independent fields, use one `useHeldState` per field. Pass validation messages straight
to each editor. This works without a reactivity adapter.

```tsx demo
import { Message } from '@loyc/hydral';

const name = useHeldState('');
const errors = name.get().trim() ? [] : [new Message('Enter a name')];
return (
    <c.FlexCol>
        <e.TextBox label="Name" value={name} messages={errors}/>
        <m.Button disabled={!!errors.length} onClick={() => console.log(name.get())}>Save</m.Button>
    </c.FlexCol>
);
```

## Nested models with `holdTree`

`holdTree(model, options?)` returns a `Proxy` over `model` where reading any property (or nested
object property) returns a cached `Holder` whose `$name` is its dotted path, such as
`'hydraulics.pumpSize'`.

```ts
import { holdTree } from '@loyc/hydral';

const plant = { hydraulics: { pumpSize: 42 } };
const tree = holdTree(plant);
tree.hydraulics.pumpSize.get(); // 42
tree.hydraulics.pumpSize.$name; // 'hydraulics.pumpSize'
```

Keep these rules in mind when using `holdTree`:

- **Don't use the root as a holder.** What `holdTree(model)` returns has only child holders, and no `get` or `set` of
  its own.
- **Avoid nested properties named `get`, `set` or `$name`**, since nested nodes use those names for the holder API. If
  your model has such a property, read it from the parent's value: `tree.valve.get().set`. (At the top level of the
  model, these names cause no problem.)
- **Create missing parent objects before you write to their properties.** If `plant.hydraulics` is `null` or
  `undefined`, `tree.hydraulics.pumpSize.get()` returns `undefined`, but calling its
  `set` throws an error.
- **Keep your holders when you replace a parent object.** After `plant.hydraulics = { pumpSize: 50 }`,
  `tree.hydraulics.pumpSize` reads from the new object.
- **Call `holdTree` wherever it is convenient**, even each time a component renders, as in `holdTree(p.order)`. It costs
  little until you use its holders. If you need the same holder objects on every render, create the tree once, for
  example next to a global model.
- **Replace arrays and built-in objects as a whole** (`Date`, `RegExp`, `Error`, `Map`, `Set` and functions). In
  TypeScript, their nodes have only `get`, `set` and `$name`, not holders of their elements or properties.
- **In `options.onChanging`, expect the dotted path without the prefix** as the third argument: `options.prefix` affects
  only `$name`. The other options are those of `holdProps`.

### Validating a nested form

Install [a tracking adapter](validation-units-reactivity.md#reactivity) at startup. Create the
model and its bindings once per form. `makeReactiveState` is shallow, so call it for each editable
object. If you replace a nested object, make its replacement reactive too. For complex trees,
see [MobX and Legend-State](validation-units-reactivity.md#complex-nested-state).

Here `const [order] = useState(() => ...)` keeps one model for the lifetime of this form.
The form edits its properties directly, so it never needs React's setter to replace the model.

```tsx demo
import { useState } from 'react';
import { holdTree, makeReactiveState, Message } from '@loyc/hydral';
import { IssuesContext, Observer } from '@loyc/hydral/react';

function ShippingForm() {
    const [order] = useState(() => makeReactiveState({
        name: '', email: '', express: false,
        address: makeReactiveState({ street: '', city: '', postalCode: '' }),
    }));
    const [h] = useState(() => holdTree(order));
    return <Observer>{() => {
        const issues = new Map<string, Message[]>();
        if (!order.name.trim())
            issues.set('name', [new Message('Enter a name')]);
        if (order.express && !order.address.postalCode.trim())
            issues.set('address.postalCode', [new Message('Required for express shipping')]);
        return (
            <IssuesContext.Provider value={issues}>
                <c.FlexCol gap={8}>
                    <e.TextBox label="Name" value={h.name}/>
                    <e.TextBox label="Email" value={h.email}/>
                    <e.TextBox label="Street" value={h.address.street}/>
                    <e.TextBox label="City" value={h.address.city}/>
                    <e.TextBox label="Postal code" value={h.address.postalCode}/>
                    <e.CheckBox label="Express shipping" value={h.express}/>
                    <m.Button disabled={!!issues.size} onClick={() => console.log(order)}>Save</m.Button>
                </c.FlexCol>
            </IssuesContext.Provider>
        );
    }}</Observer>;
}
```

`Observer` runs validation again when a property it read changes. The postal code editor finds its
message by `h.address.postalCode.$name`. Replace `console.log(order)` with your save function.
