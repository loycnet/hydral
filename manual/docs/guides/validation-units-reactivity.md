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
- `NumberBox` parses typed numbers in the user's locale (`parseTypedNumber`), groups thousands when
  unfocused, and steps values with arrow keys or optional `step` buttons.
- Use `unit.over(denominator)` and `unit.times(other)` to build derived ratio and product units
  (units with a non-zero `offset` cannot be multiplied or divided).
- Use `holdWithUnit(holder, unit)` to adapt a numeric holder into display units for any consumer.

## Validation

Editors show validation errors and warnings from four sources:

1. The `parse` prop returning or throwing an `Error`.
2. The holder's `set()` function throwing an `Error`.
3. The `messages` prop (`readonly Message[]`) passed directly to the editor.
4. `IssuesContext`, which provides a `ValidationIssues` map (`ReadonlyMap<string, readonly Message[]>`)
   matched against each holder's `$name` (prefixed by any enclosing `<IssueScope prefix="...">` or
   `HoldOptions.prefix`).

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

In text and number editors, unparseable text stays in the box with an error while focused; pressing
Escape reverts unsaved text. By default, blurring reverts invalid text to the model's value; pass
`keepBadText` to leave invalid text in the box after blur, and `showErrorEarly` to control whether
errors appear while typing before blur.

With `preview`, a text editor waits for confirmation before storing valid input. At confirmation,
the editor discards the draft if the stored value differs from the one it started with, even
when both format to the same text. It keeps no history of intervening changes. For
holders that return fresh objects, pass `equals` to compare their contents, for example
`equals={(a, b) => a.getTime() === b.getTime()}` for dates. Replace objects instead of mutating
them in place so the editor can compare the old value with the new one.

## Reactivity

Heads wrap every widget in `reactive()` from `@loyc/hydral/react`. How `reactive()`, `box()`,
`makeReactiveState()`, `runInAction()`, `Observer`, and `useComputed()` behave depends on the
installed `ReactivityAdapter`:

| Adapter | Where it comes from | Behavior |
|---|---|---|
| `dummyReactivityAdapter` *(default)* | `@loyc/hydral/react` | No reactivity beyond React's own (`useHeldState` / `useState`). `reactive()` is a pass-through and `box()` returns a plain `holdValue()`. |
| `simpleReactivityAdapter` | `@loyc/hydral/react` | Lightweight, zero-dependency tracker: `reactive()` components re-render when a `box()` or `makeReactiveState()` field they read changes, and `runInAction()` batches invalidations. |
| `mobxReactivityAdapter` | `@loyc/hydral/mobx` | Connects Hydral widgets to MobX and `mobx-react-lite`: widgets observe MobX observables automatically, `box()` creates MobX boxes, `useComputed()` memoizes with MobX `computed()`, and edits run in MobX actions. |

Install an adapter once at startup via `initUi({ reactivity: ... })` (or
`installReactivityAdapter(...)`), before rendering or creating boxes:

```tsx
import { makeAutoObservable } from 'mobx';
import { holdProps } from '@loyc/hydral';
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { e, initUi, reactive } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });

const model = makeAutoObservable({ name: 'Tank 7' });

const NameField = reactive(function NameField() {
  const h = holdProps(model, ['name']);
  return <e.TextBox label="Name" value={h.name}/>;
});
```

If you do not want MobX, install `simpleReactivityAdapter` instead and create reactive state with
`box(initial)` or `makeReactiveState(initial)` (shallow, identity-compared fields — replace arrays
and objects rather than mutating them in place). Use `<Observer>{() => ...}</Observer>` when you
need reactive tracking inside a component that is not itself wrapped in `reactive()`.
