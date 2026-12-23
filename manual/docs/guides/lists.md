# Lists, Searchable Selects, ComboBox, and Multi-Choice Editors

Hydral shares data-oriented contracts across its choice widgets, so switching between a radio group,
a dropdown, and a list box usually means changing only the widget name.

## Virtualized `e.ListBox`

`e.ListBox` renders a scrollable list for picking one option (`ChoiceEditorProps<T>`) or multiple
options (`multiple`, taking `HolderGet<readonly T[], T[]>`):

- **Automatic virtualization:** when a list has more than 100 options (or whenever `virtualize` is
  `true`), `e.ListBox` renders only the rows near the visible viewport plus the keyboard cursor row.
- **Variable row heights:** pass `rowHeight` as an initial estimate in pixels; heads measure
  rendered rows and update a Fenwick tree (`ListRowLayout` / `SumTree`) in $O(\log n)$ time so
  scrolling stays smooth even with thousands of rows of differing heights.
- **Keyboard cursor and `onPick`:** arrow keys move the cursor row, while Enter (and Space in
  single-choice mode) chooses it and fires `onPick(option, index)`. Pass a `cursor` holder and
  `focusable={false}` when another widget (such as a search box) owns keyboard focus.
- **Multiple selection:** pass `multiple` to hold an array of chosen options. By default, clicking
  selects one row and Ctrl/Shift+click extends the selection; set `toggleOnClick` so plain clicks
  toggle rows instead.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

const items = Array.from({ length: 5000 }, (_, i) => `Sensor ${i + 1}`);

function SensorList() {
  const selected = useHeldState(items[0]);
  return (
    <e.ListBox label="Sensor" value={selected} options={items}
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
  `options`, `e.Select` displays it in the list so it is never silently lost.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

const cities = ['Calgary', 'Edmonton', 'Vancouver', 'Toronto', 'Montreal'];

function CityPicker() {
  const city = useHeldState<string | undefined>(undefined);
  return (
    <e.Select label="City" value={city} options={cities} searchable noneLabel="(Any city)"/>
  );
}
```

## `e.ComboBox`

`e.ComboBox` combines a free-text `e.TextBox` with a filtered dropdown of suggestions:

- Users can type any value or pick from matching `options` using the arrow keys and Enter.
- For non-string value types `T`, provide `stringify` and `parse` (as on `e.TextBox`) along with
  `optionLabel` when display labels differ from the formatted value.

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

function FluidInput() {
  const fluid = useHeldState('water');
  return (
    <e.ComboBox label="Fluid" value={fluid}
                options={['water', 'brine', 'diesel', 'glycol']}/>
  );
}
```

## Other multi-choice editors

For small sets of options where a scrolling list is unnecessary, swap `e.ListBox multiple` for
`e.ToggleButtons` (joined push buttons) or `e.CheckBoxGroup` (a group of checkboxes) — all three
share `MultiChoiceEditorProps<T>`:

```tsx
import { e, useHeldState } from '@loyc/hydral/react';

function AlertChannels() {
  const channels = useHeldState<string[]>(['email']);
  return (
    <e.ToggleButtons label="Alerts" value={channels}
                     options={['email', 'sms', 'webhook']}/>
  );
}
```
