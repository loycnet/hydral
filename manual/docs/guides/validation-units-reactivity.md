# Units, Validation, and Reactivity

## Units and numbers

`Unit` (from `@loyc/hydral`) converts linearly between a base unit stored in your model and the unit
displayed to the user: `display = base * factor + offset`.

```ts
import { Unit } from '@loyc/hydral';

const cubicMeters = new Unit('m³', 1, { decimals: 2 });
const liters = new Unit('L', 1000, { decimals: 0 });
const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });
const hours = new Unit('h', 1 / 3600, { decimals: 1 });
const litersPerHour = liters.over(hours); // derived ratio unit
```

- Pass a `Unit` (or a plain suffix string like `"%"`) directly to `<e.NumberBox unit={...}/>` or
  `<e.Slider unit={...}/>`.
- `NumberBox` parses typed numbers in the user's locale (`parseNumericInput`), groups thousands when
  unfocused, and steps values with arrow keys or optional `step` buttons.
- Use `unit.over(denominator)` and `unit.times(other)` to build derived ratio and product units. Don't
  call them on or with units that have an `offset`, such as °C: they throw an error.
- Use `holdWithUnit(holder, unit)` to adapt a numeric holder into display units for any consumer.

## Validation

To show an error or a warning in an editor, do one of these:

1. Return or throw an `Error` in the function that you pass as `parse`.
2. Throw an `Error` in the holder's `set()` function.
3. Pass an array of `Message`s to the editor as its `messages` prop.
4. Provide an `IssuesContext` around your form. Its value is a `ValidationIssues` map
   (`ReadonlyMap<string, readonly Message[]>`) whose keys are the `$name`s of holders. If the form is in an
   `<IssueScope prefix="...">`, or you gave its holders a `HoldOptions.prefix`, include the prefix in the keys.

An editor shows its own `parse` / `set` error first, or else the most severe `Message` (`'Error'`,
`'Warning'`, `'Note'`, `'Info'`, `'Debug'`), preferring `shortMessage` when present.

```tsx
import { holdProps, Message, type ValidationIssues } from '@loyc/hydral';
import { c, e, IssuesContext, IssueScope } from '@loyc/hydral/react';

const tank = { name: 'Tank 7', fillPercent: 95 };
const issues: ValidationIssues = new Map([
  ['primary.name', [new Message('Tank names must be unique', 'Error', 'Name taken')]],
  ['primary.fillPercent', [new Message('Above 90% may overflow when heated', 'Warning')]],
]);

function ValidatedSection() {
  const h = holdProps(tank, ['name', 'fillPercent']);
  return (
    <IssuesContext.Provider value={issues}>
      <IssueScope prefix="primary.">
        <c.FlexCol gap={8}>
          <e.TextBox label="Name" value={h.name}/>
          <e.Slider label="Fill level" value={h.fillPercent} min={0} max={100} unit="%"/>
        </c.FlexCol>
      </IssueScope>
    </IssuesContext.Provider>
  );
}
```

### Text editing and error timing

While a text or number editor has the focus, text that it cannot parse stays in the box with an error, and Escape
reverts it. When the editor loses the focus, invalid text reverts to the model's value. To leave it in the box
instead, pass `keepBadText`. Then the first error appears only when the editor loses the focus. (After that, errors
appear while the user types, until the editor loses the focus without an error.) To show errors while typing from the
start, pass `showErrorEarly` too.

With `preview`, a text editor waits for confirmation before storing valid input. At confirmation,
the editor discards the draft if the stored value differs from the one it started with, even
when both format to the same text. It keeps no history of intervening changes. If your holder
returns a new object on every read, pass `equals` to compare contents, for example
`equals={(a, b) => a.id === b.id}`. Date and time editors do not need it: they compare the times
that the values stand for. Replace objects instead of mutating them in place so the editor can
compare the old value with the new one.

## Reactivity

Heads wrap every widget in `reactive()`. How `reactive()`, `Observer` and `useComputed()` from
`@loyc/hydral/react` and `box()`, `makeReactiveState()` and `runInAction()` from `@loyc/hydral`
behave depends on the installed `ReactivityAdapter`:

| Adapter | Where it comes from | Behavior |
|---|---|---|
| `dummyReactivityAdapter` *(default)* | `@loyc/hydral` | No reactivity beyond React's own (`useHeldState` / `useState`). `reactive()` is a pass-through and `box()` returns a holder like that of `holdValue()`. |
| `simpleReactivityAdapter` | `@loyc/hydral/react` | Lightweight, zero-dependency tracker: `reactive()` components re-render when a `box()` or `makeReactiveState()` field they read changes, and `runInAction()` batches invalidations. |
| `mobxReactivityAdapter` | `@loyc/hydral/mobx` | Connects Hydral widgets to MobX and `mobx-react-lite`: widgets observe MobX observables automatically, `box()` creates MobX boxes, `useComputed()` memoizes with MobX `computed()`, and edits run in MobX actions. |

Install an adapter once at startup via `initUi({ reactivity: ... })` (or
`setReactivityAdapter(...)`), before rendering or creating boxes:

```tsx
import { observable } from 'mobx';
import { holdTree } from '@loyc/hydral';
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { e, initUi, reactive } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });

const order = observable({ address: { city: 'Calgary', postalCode: '' } });
const fields = holdTree(order);

const CityField = reactive(function CityField() {
  return <e.TextBox label="City" value={fields.address.city}/>;
});
```

If you do not want MobX, install `simpleReactivityAdapter` instead and create reactive state with
`box(initial)` or `makeReactiveState(initial)` (shallow, identity-compared fields — replace arrays
and objects rather than mutating them in place). Use `<Observer>{() => ...}</Observer>` when you
need reactive tracking inside a component that is not itself wrapped in `reactive()`.

### Complex nested state

For a large tree of editable objects, we recommend MobX with the adapter above.
[MobX](https://mobx.js.org/observable-state.html) observes nested plain objects and arrays by
default. It does not observe class instances, so make those observable yourself, for example by
calling `makeAutoObservable(this)` in the constructor.
The example shares one order. For independent forms, create an order per form and pass it
as a prop. The adapter runs editors' writes and the `set()` of holders from `holdProp`, `holdProps`
and `holdTree` in MobX actions. Wrap your own assignments to the model, such as `order.address.city = 'Banff'`, in actions too.

If your app already uses [Legend-State](https://www.legendapp.com/open-source/state/v3/intro/getting-started/),
subscribe in the component with `useValue` and give the editor a holder. This approach needs no
Hydral adapter for Legend-State.

```tsx
import { observable } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import { e } from '@loyc/hydral/react';

const order$ = observable({ address: { city: 'Calgary' } });

function CityField() {
    useValue(order$.address.city); // re-renders when the city changes
    return <e.TextBox label="City" value={{
        get: () => order$.address.city.peek(),
        set: next => order$.address.city.set(next),
    }}/>;
}
```
