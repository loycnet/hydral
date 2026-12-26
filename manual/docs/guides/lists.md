# Lists, Searchable Selects, ComboBox, and Multi-Choice Editors

Hydral shares data-oriented contracts across its choice widgets, so switching between a radio group,
a dropdown, and a list box usually means changing only the widget name.

## Virtualized `e.ListBox`

`e.ListBox` renders a scrollable list. Give it a holder of one option as `value`, a holder of an array
of options as `selection` to let the user choose several, or neither just to show the options:

- **Automatic virtualization:** when a list has more than 100 options (or whenever `virtualize` is
  `true`), `e.ListBox` renders only the rows near the visible viewport plus the keyboard cursor row.
- **Variable row heights:** pass `rowHeight` as an estimate in pixels. The list measures the rows that it
  renders and adjusts, so scrolling stays smooth even with thousands of rows of differing heights.
- **Keyboard cursor and `onPick`:** arrow keys move the cursor row, while Enter (and Space in
  single-choice mode) chooses it and fires `onPick(option, index)`. Pass a `cursor` holder and
  `focusable={false}` when another widget (such as a search box) owns keyboard focus.
- **Optional "(None)" row:** with `value`, supply `noneLabel` or `noneValue` to let users clear the
  choice, as in `e.Select` below. `onPick` and `cursor` give that row the index -1.
- **Selection mode (`selMode`):** with `selection`, `selMode` defaults to `'multi'` (clicking
  selects one row and Ctrl/Shift+click extends the selection), or `'invertCtrl'` in React Native
  (where tapping toggles a row and a long press extends the selection). Pass `selMode="invertCtrl"`
  so plain clicks toggle rows on any head, `selMode="single"` to limit the selection to one option,
  or `selMode="none"` to leave selection unchanged and fire `onPick` only.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

const items = Array.from({ length: 5000 }, (_, i) => `Sensor ${i + 1}`);

function SensorList() {
  const selected = useHeldState(items[0]);
  return (
    <e.ListBox label="Sensor" value={selected} list={items}
               rowHeight={28} style={{ height: 220 }}/>
  );
}
```

## Searchable `e.Select`

`e.Select` shows the current choice in a compact control and opens a popup list on click or
keyboard activation:

- **Built-in search:** whenever `options.length > 20` (or when `searchable={true}`), `e.Select`
  shows a search box inside its popup and ranks matching options best-first. Set `searchable={false}`
  to disable search on long lists.
- **Optional "(None)" row:** supply `noneLabel` (default `"(None)"`, translated via `t()`) or
  `noneValue` to let users clear the selection. If `T` does not include `undefined`, pass an
  explicit `noneValue`.
- **Unlisted values preserved:** if the holder currently stores a non-empty value not found in
  `list`, `e.Select` displays it in the list so it is never silently lost.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

const cities = ['Calgary', 'Edmonton', 'Vancouver', 'Toronto', 'Montreal'];

function CityPicker() {
  const city = useHeldState<string | undefined>(undefined);
  return (
    <e.Select label="City" value={city} list={cities} searchable noneLabel="(Any city)"/>
  );
}
```

## `e.ComboBox`

`e.ComboBox` combines a free-text `e.TextBox` with a filtered dropdown of suggestions:

- Users can type any value or pick from the matching options of `list` using the arrow keys and Enter. To
  allow only the options of `list`, use a searchable `e.Select` instead.
- As with `e.TextBox`, provide `parse` unless `T` accepts every string. Use `stringify` to format the
  value and `getLabel` when display labels differ from the formatted value.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

function FluidInput() {
  const fluid = useHeldState('water');
  return (
    <e.ComboBox label="Fluid" value={fluid}
                list={['water', 'brine', 'diesel', 'glycol']}/>
  );
}
```

## Other multi-choice editors

For small sets of options where a scrolling list is unnecessary, use `e.ToggleButtons` (joined
push buttons) or `e.CheckBoxGroup` (a group of checkboxes). Both take `MultiChoiceEditorProps<T>`:
pass the holder of chosen options as `value`, rather than the `selection` of a ListBox.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

function AlertChannels() {
  const channels = useHeldState<string[]>(['email']);
  return (
    <e.ToggleButtons label="Alerts" value={channels}
                     list={['email', 'sms', 'webhook']}/>
  );
}
```
