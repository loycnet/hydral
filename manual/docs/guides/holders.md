# Holders

A `Holder<T>` bundles a getter and a setter into a single object so parent and child components
exchange two-way bindings without threading separate `value` and `onChange` props through every
layer.

```ts
export type Holder<T, TSet = T> = {
  get: () => T;
  set(this: HolderGet<T, TSet>, newValue: TSet): void;
  readonly $name?: string;
};
```

- **`HolderGet<T, TSet = T>`** makes `set` optional. Passing a holder without `set` to any Hydral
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
- **`useHeldStateIfNotGivenBy(override, initial)`** returns `override` when supplied, or local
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

- **`hold(value)`** creates a trivial read-only `HolderGet<T>`.
- **`holdValue(initialValue, onChanging?, delayedWrite?, onChangingThis?)`** creates a mutable
  standalone `Holder<T>` (not reactive on its own; see [Reactivity](validation-units-reactivity.md#reactivity)
  for `box()`).
- **`holdProp(model, attr, options?)`**, **`holdProps(model, propNames, options?)`**, and
  **`holdAllProps(model, options?)`** wrap properties of a model object and set each holder's
  `$name` to the property name (prefixed by `options.prefix` when given). `HoldOptions` also
  supports `onChanging` (which can normalize a write by returning a replacement value, or reject it
  by throwing an `Error`) and `delayedWrite`. Set `delayedWrite: true` whenever `onChanging` may
  throw to reject a value — by default, Hydral assigns the new value to `model` before calling
  `onChanging`.
- **`holdStates(component, stateNames, ...)`** wraps properties of a React class component's
  `state`.
- **`holdWithUnit(holder, unit)`** adapts a numeric `Holder<number>` between a base unit stored in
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

- **Root vs nested nodes:** the root returned by `holdTree(model)` exposes only child holders (it
  is not itself a `Holder`, so top-level model properties named `get`, `set`, or `$name` do not
  collide). Nested nodes reserve `get`, `set`, and `$name` for the holder API; read nested model
  properties with those names from the node's `get()` result.
- **Stable child holders:** replacing a parent object (`plant.hydraulics = { pumpSize: 50 }`)
  preserves existing child holders — `tree.hydraulics.pumpSize.get()` reads from the new object.
- **Missing intermediate objects:** if an intermediate object is `null` or `undefined`, reading a
  descendant holder returns `undefined`. Writing to a descendant requires its parent object to
  exist.
- **Leaf types:** arrays and built-in objects (`Date`, `RegExp`, `Error`, `Map`, `Set`, and
  functions) expose only the holder API in TypeScript rather than child holders.
- **Options:** `options.onChanging` receives the unprefixed dotted path as its third argument;
  `options.prefix` affects only `$name`.
