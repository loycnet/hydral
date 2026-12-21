# Hydra

A multi-headed React UI toolkit: write components once against renderer-neutral widget contracts,
and swap **heads** at startup to render them as HTML (`@loyc/hydra-html`), Material UI
(`@loyc/hydra-html-mui`), React Native (`@loyc/hydra-native`), a text terminal (`@loyc/hydra-tui`), or
another UI framework.

> **Note:** `holders` 5.0.1 was the last release of the `holders` package (git tag `v5.0.1`). This
> repository now holds its redesigned successors, the Hydra packages, which start at version 0.1.0.

## What is in the box

- **Multi-headed widget system (`@loyc/hydra/react`):** editors (`e`), containers (`c`),
  miscellaneous widgets (`m`) and SVG elements (`s`) with shared prop contracts and hooks
  for editing, navigation, layout and list virtualization. Both `@loyc/hydra-html` and
  `@loyc/hydra-native` implement the full set.
- **Holders (`@loyc/hydra`):** two-way getter/setter bundles (`Holder<T>`) that let you "speak
  easy to your components" without threading `value` and `onChange` pairs through every layer.
- **Cross-head styling (`@loyc/hydra/css`):** CSS-like camelCase style objects with nesting,
  custom properties, `extends`, and cascade layers. `@loyc/hydra-html` compiles them to CSS `@layer`
  rules; `@loyc/hydra-native` evaluates them with `StyleEngine`.
- **Units, numbers, and validation (`@loyc/hydra`):** linear `Unit` conversions, locale-aware
  number parsing and formatting, and structured validation (`Message`, `ValidationIssues`,
  `IssuesContext`).
- **Translation (`@loyc/hydra`):** the widgets' own phrases go through `t()`, which asks the
  translators you install: any translation system, or Hydra's `TranslationMap`s, with
  `widgetTranslations` in eight languages.
- **Pluggable reactivity (`@loyc/hydra/mobx`):** an optional `mobxReactivityAdapter` so widgets
  re-render automatically when MobX observables they read change.

## Packages

| Package | Role |
|---|---|
| `@loyc/hydra` | Zero-React core: `Holder<T>`, `hold*` helpers, `Unit`, number parsing/formatting, `Message` and `ValidationIssues`, and translation (`t`, `makeTranslator`, `widgetTranslations`). |
| `@loyc/hydra/react` | Widget prop contracts, the `e`/`c`/`m`/`s` registries, `initUi()`, contexts, `useHeldState`, `reactive()`, `MessageBox`, and head-neutral behavior hooks. |
| `@loyc/hydra/mobx` | `mobxReactivityAdapter` for MobX + `mobx-react-lite`. |
| `@loyc/hydra/css` | Style language types, `compileStyleSheets()` / `compileNodeStyle()` for browser heads, and `StyleEngine` for non-browser heads. |
| `@loyc/hydra-html` | HTML head (`htmlHead`), styled by compiling its `defaultSheet` and app themes to CSS. Requires React `>=18`. |
| `@loyc/hydra-html-mui` | MUI head (`htmlMuiHead`): `htmlHead` with its editors, buttons, menus, dialogs, tabs and lists made of Material UI 9 components, themed by MUI's `ThemeProvider`. Requires `@mui/material` `^9.6` and Emotion. |
| `@loyc/hydra-native` | React Native head (`nativeHead`), styled by `StyleEngine`. Requires React `>=19`, React Native `>=0.82` (New Architecture) and `react-native-svg` `^15.16.2`. |
| `@loyc/hydra-tui` | Terminal head (`tuiHead`): `renderTui()` renders the widgets in a text terminal from Node.js `>=22.12`, also over SSH, with the mouse, hover and joined box-drawing borders; styled by `StyleEngine`. Requires React `>=19.3`. See [docs/design/tui-head.md](docs/design/tui-head.md). |

Every package is written in TypeScript and built to both ES modules (`dist/esm`) and CommonJS
(`dist/cjs`) targeting ES2020, with `.d.ts` files for each, so they can be used equally well from
JavaScript and TypeScript projects.

## Programming should always be this easy

This library lets you describe most lines of a form with only 1 to 4 lines of code — and the same
component renders on the web or on React Native depending on which head you install at startup:

```tsx
import { makeAutoObservable } from 'mobx';
import { holdProps, Unit } from '@loyc/hydra';
import { mobxReactivityAdapter } from '@loyc/hydra/mobx';
import { c, e, initUi, m, reactive } from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html'; // or: import { nativeHead } from '@loyc/hydra-native'

initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });

const cubicMeters = new Unit('m³', 1, { decimals: 2 });
const liters = new Unit('L', 1000, { decimals: 0 });
const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });

class Tank {
  name = 'Tank 7';
  volume = 1.5;        // stored in m³
  temperature = 293.15; // stored in K
  fillPercent = 40;
  shape: 'cylinder' | 'sphere' | 'box' = 'cylinder';
  alarms = true;
  units: Unit = liters;
}

const tank = makeAutoObservable(new Tank());

const TankForm = reactive(function TankForm() {
  const t = holdProps(tank, ['name', 'volume', 'temperature', 'fillPercent', 'shape', 'alarms', 'units']);
  return (
    <c.FlexCol gap={10}>
      <e.TextBox label="Name" value={t.name} tooltip="Shown on the site map"/>
      <e.NumberBox label="Volume" value={t.volume} unit={t.units.get()} min={0}
                   atEnd={<e.Select value={t.units} options={[liters, cubicMeters]}
                                    optionLabel={u => u.suffix} labelPlacement="none" label="Volume unit"/>}/>
      <e.NumberBox label="Temperature" value={t.temperature} unit={celsius} step={0.5}/>
      <e.Slider label="Fill level" value={t.fillPercent} min={0} max={100} unit="%"/>
      <e.RadioGroup label="Shape" value={t.shape} options={['cylinder', 'sphere', 'box'] as const}/>
      <e.Switch label="Alarms" value={t.alarms}/>
      <c.FlexRow>
        <m.Button primary onClick={() => console.log(tank)}>Save</m.Button>
      </c.FlexRow>
    </c.FlexCol>
  );
});
```

Head-neutral components use `<m.Span>` instead of HTML elements such as `<span>` or `<b>` for
inline text, and `<m.Heading level={2}>` instead of `<h2>`, since non-HTML heads such as React
Native cannot render HTML elements.
Code written as HTML can instead opt in to HTML-like JSX with
`"jsxImportSource": "@loyc/hydra/jsx"`, which turns `<b>`, `<div>`, `<p>`, `<h2>`, `<br/>` and
a few other tags into those widgets (see docs/design/widgets.md).

## The multi-headed architecture

`@loyc/hydra/react` exports four registries.

| Registry | Widgets |
|---|---|
| `e` (editors) | `TextBox`, `TextArea`, `NumberBox`, `Slider`, `CheckBox`, `Switch`, `RadioGroup`, `SegmentedControl`, `Select`, `ListBox`, `ComboBox`, `ToggleButtons`, `CheckBoxGroup`, and the [plain widgets](docs/design/widgets.md#registries) `DateBox`, `TimeBox`, `DateTimeBox`, `PresetColors`, `ColorWheel`, `ColorBar`, `ColorChoice` and `ColorSelect` |
| `c` (containers) | `FlexRow`, `FlexCol`, `Div`, `Popup`, `Modal`, `Tabs`, `TabPanels`, `ButtonBar`, `SplitPane`, `Scroller`, `GroupBox`, `Expander`, and `Html`, the [escape hatch to HTML](docs/design/widgets.md#html-outside-the-widgets-chtml) |
| `m` (misc) | `Button`, `Field`, `InfoTip`, `Span`, `Heading`, `Svg`, `ProgressBar`, `Image`, `Link`, `Menu`, `MenuButton`, `ContextMenu`, `TabStrip`, `Draggable`, `Separator`, `HScrollBar`, `VScrollBar` |
| `s` (SVG) | [Elements inside `m.Svg`](docs/design/widgets.md#svg-drawings), including `G`, `Path`, `Circle`, `Rect`, `Text`, gradients, clips and masks |

`@loyc/hydra/react` also provides the head-neutral `MessageBoxProvider` / `useMessageBox()` and
`MessageBox` (plus `showQuestion`, `showYesNoQuestion`, `showYesNoCancelQuestion`, and
`showOkCancelQuestion`), built on `c.Modal`.

Key properties of the registry design:

- **Swappable and customizable:** `initUi({ heads: htmlHead })` populates `e`, `c`, `m` and `s`.
  Passing additional partial heads overrides individual entries — for example,
  `initUi({ heads: [htmlHead, { e: { TextBox: MyTextBox } }] })`. Because library widgets reach each other
  through the registries (for instance, every editor renders `<m.Field>` and searchable selects
  render `<e.ListBox>` inside `<c.Popup>`), replacing one entry updates every widget that uses it.
- **Data-oriented contracts:** prop types follow the type of data being edited rather than how the
  control looks, so widgets for the same type are interchangeable: `NumberBox` and `Slider` share
  `NumberEditorProps`, `RadioGroup` / `SegmentedControl` / `Select` share `ChoiceEditorProps`, and
  `ToggleButtons` / `CheckBoxGroup` / multi-select `ListBox` share `MultiChoiceEditorProps`.
- **Head-specific props:** each widget's props type intersects an `...Extras` interface that heads
  augment with prefixed props — such as `htmlInput={{ autoComplete: 'off' }}` in `@loyc/hydra-html` or
  `nativeTextInput={{ ... }}` in `@loyc/hydra-native` — so head-specific attributes cannot collide and
  other heads safely ignore them.
- **Accessibility props:** every widget takes `role`, the `aria-*` props and `title` on its root;
  the React Native head passes `role` and the `aria-*` props that React Native supports.
- **Shared contexts:** `LabelPlacementContext` (`'left' | 'top' | 'border' | 'none'`),
  `TooltipModeContext` (`'infotip' | 'title'`), `ReadOnlyContext`, and `IssuesContext` (with
  `IssueScope`) configure whole subtrees across any head.

See [docs/design/widgets.md](docs/design/widgets.md) for the full contract, head behavior, and layout details.

## Holders: speak easy to your components

React tutorials for beginners teach you to separately send state to child components, and then
receive new state back from those child components through an `onChange` handler. For instance, if
you've written a `Slider` component to edit a numeric value, you might use it like this:

```tsx
<Slider value={props.cacheSize}
        onChange={value => props.onCacheSizeChanged(value)}
        min={1} max={20} step={1} style={{ width: '12em' }}/>
```

And then, whatever code creates *your* component has to do the same thing again, sending in its own
value for `onCacheSizeChanged`.

Holders remove both of these annoyances by bundling the getter (`props.cacheSize`) together with
the setter (`value => props.onCacheSizeChanged(value)`), in order to simplify communication between
components to this:

```tsx
<e.Slider value={props.cacheSize}
          min={1} max={20} step={1} style={{ width: '12em' }}/>
```

Plus, you don't have to write a `Slider` component — this library already includes it.

The getter/setter bundle is called `Holder<T, TSet = T>` (with `HolderGet<T, TSet = T>` when `set`
is optional; any editor given a holder without `set` automatically becomes read-only):

```ts
export type Holder<T, TSet = T> = {
  get: () => T;
  set(this: HolderGet<T, TSet>, newValue: TSet): void;
  readonly $name?: string;
};
```

If `cacheSize` is a `Holder<number>` object, `cacheSize.get()` returns the current value and
`cacheSize.set(v)` updates `cacheSize` with a new value. The optional `$name` identifies the held
property so widgets can look up validation messages in `IssuesContext`.

`@loyc/hydra` does not use or need React or JSX, and includes helpers to create holders (and you
can write your own custom holders as necessary):

- `hold(value)` — trivial read-only holder.
- `holdValue(initialValue, onChanging?, delayedWrite?, onChangingThis?)` — mutable standalone
  holder.
- `holdProp(model, attr, options?)`, `holdProps(model, propNames, options?)`,
  `holdAllProps(model, options?)` — wrap properties of an object, setting each holder's `$name`
  (with an optional `prefix`, plus `onChanging` and `delayedWrite` in `HoldOptions`).
- `holdTree(model, options?)` — returns a Proxy over `model` where every property (and nested
  object property) yields a cached `Holder` with a dotted `$name` such as `'hydraulics.pumpSize'`.
  The root exposes only child holders. Nested nodes reserve `get`, `set`, and `$name` for the
  holder API; read model properties with those names through the node's `get()` result.
  Replacing a parent object preserves its child holders. Missing intermediate objects make
  descendant reads return `undefined`; writes require the parent object to exist. Arrays and
  built-in values such as `Date`, `Map`, and `Set` expose only the holder API in TypeScript.
  `onChanging` receives the unprefixed dotted path; `prefix` affects only `$name`.
- `holdStates(component, stateNames, ...)` — wrap React class component state.
- `holdWithUnit(holder, unit)` — adapt a numeric holder between a base unit and a display `Unit`.
- In `@loyc/hydra/react`: `useHeldState(initial)` (wraps React `useState(initial)` in a
  `Holder<S>` whose `set()` updates `get()` immediately and safely stores function values),
  `useHeldStateIfNotGivenBy`, and `useHeldStateIfNotHolder`.

## Cross-head styling

Widgets in every head are styled with the same CSS-like style language in `@loyc/hydra/css`:

```tsx
import { installTheme } from '@loyc/hydra-html'; // same API in @loyc/hydra-native

installTheme({
  '*': { '--h-accent': '#0a66c2', '--h-label-width': '11em' },
  Button: {
    borderRadius: 6,
    '&:hover': { opacity: 0.9 },
  },
  TextBox: {
    '&:invalid frame': { borderColor: 'var(--h-error)' },
  },
});
```

- Properties use React's camelCase names (with TypeScript rejecting misspelled properties).
- Selectors match widget types (`TextBox`), parts (`label`, `frame`, `input`), classes, and states
  (`:hover`, `:focus`, `:invalid`, `:disabled`, `:read-only`), with Sass-like nesting (`&`),
  `extends` (for sharing rules and mixins), custom properties (`var(--h-accent)`), shorthands, and
  cascade layers (later themes beat earlier ones regardless of specificity, and a widget's own
  `style` prop beats all themes).
- `@loyc/hydra-html` compiles `defaultSheet` and themes into CSS `@layer` rules (so browser apps never
  bundle `StyleEngine`). `@loyc/hydra-native` evaluates the exact same style language with
  `StyleEngine` and converts the result to React Native `ViewStyle` and `TextStyle` objects.

See [docs/design/css-engine.md](docs/design/css-engine.md) for the full style language reference.

## Units, validation, and reactivity

### Units and numbers

`Unit` converts linearly between a base unit stored in your model and the unit shown to the user
(`display = base * factor + offset`), with configurable `prefix`, `suffix`, `decimals`, and derived
units via `unit.over(denominator)` and `unit.times(other)`. `NumberBox` and `Slider` accept a
`unit` prop directly; `NumberBox` parses typed numbers in the user's locale (`parseTypedNumber`),
groups digits when unfocused, and steps values with arrow keys or optional `step` buttons.

### Validation

Editors display validation errors and warnings from four sources:

1. The `parse` prop returning or throwing a `new Error`
2. The `value.set` function throwing a `new Error`
3. The `messages` prop (`readonly Message[]`) passed directly to an editor
4. `IssuesContext`, which provides a `ValidationIssues` map (`ReadonlyMap<string, readonly Message[]>`)
   matched against each holder's `$name` (prefixed by any enclosing `<IssueScope prefix="...">` or
   `HoldOptions.prefix`)

An editor displays its own parse/`set` error first, or else the most severe `Message` (`Error`,
`Warning`, `Note`, `Info`, `Debug`), preferring `shortMessage` when present. In text editors,
invalid text stays in the box with an error until blur (or stays after blur when `keepBadText` is
true, with `showErrorEarly` controlling whether errors appear before blur); pressing Escape reverts
unsaved text.

### Reactivity

Heads wrap widgets in `reactive()` from `@loyc/hydra/react`. By default (`plainReactivityAdapter`),
`reactive()` components re-render when a `box()` they read changes, so apps can keep state in boxes
(or in objects made by `makeReactiveState`, whose fields are boxes) with zero extra dependencies;
plain React state and `useHeldState` work too. `runInAction()` batches changes, and `Observer`
tracks a render function inside a component that is not `reactive()`. Passing
`mobxReactivityAdapter` (from `@loyc/hydra/mobx`) to `initUi({ reactivity: mobxReactivityAdapter })`
or `installReactivityAdapter(mobxReactivityAdapter)` makes every widget observe MobX state
automatically, makes `box()` return MobX boxes, and runs widget updates inside MobX actions.

## Translation

The widgets show a few English phrases of their own, such as "Cancel" in a `MessageBox`, "(None)"
in a Select, "Please enter a number" under a NumberBox, and screen-reader names such as "More
information". Each goes through `t()` from `@loyc/hydra` when the widget renders. The API has
three layers; see [docs/design/translation.md](docs/design/translation.md) for the details.

**1. `t` and translators, for any translation system.** A `Translator` is a function
`(untranslated, values, key) => string | undefined`. `t(untranslated, values?, key?)` asks the
installed translators in order, skipping answers that are undefined or that merely repeat the
untranslated text (with or without its `{name}` placeholders filled) or the key; with no answer
left, it fills the placeholders of the untranslated text. So a third-party system that falls back
to English fits unchanged, and `initUi()` takes translators in its `translators` setting:

```ts
initUi({ heads: htmlHead, language: 'de', translators: [makeTranslator(widgetTranslations), strataqT] });
// i18next, adapted with a lambda:
initUi({ heads: htmlHead, language: 'de', translators: [
    makeTranslator(widgetTranslations),
    (untranslated, values, key) => i18next.t(key ?? untranslated, { ...values, defaultValue: untranslated }),
] });
```

Put Hydra's maps before a third-party translator that always answers, since `t` never asks the
translators after one that gives a real answer.

**2. Helpers, for any translation system.** `fillPlaceholders(text, values)` fills `{name}`
placeholders; `choosePlural(language, count, forms)` picks a plural form by `Intl.PluralRules`;
`chooseLanguage(navigator.languages, ['en', 'de'])` picks the user's best available language.

**3. TranslationMaps, Hydra's own system.** A `TranslationMap` holds translations by phrase, then
by language; a translation is text or a function of the values, so write translation files in
TypeScript rather than JSON. `makeTranslator(map, language?)` makes a translator from one
(`'de-AT'` falls back to `'de'`; without a `language`, it follows `setLanguage`), `mergeTranslationMaps([...])` merges maps, and
`widgetTranslations` translates the widgets' phrases into de, es, fr, ja, ko, pt, ru and zh:

```ts
const appTranslations: TranslationMap = {
    'Delete {n} file(s)?': {
        en: ({ n }) => n === 1 ? 'Delete the file?' : 'Delete {n} files?',
        de: ({ n }) => n === 1 ? 'Die Datei löschen?' : '{n} Dateien löschen?',
    },
};
initUi({ heads: htmlHead, language,
         translators: [makeTranslator(mergeTranslationMaps([widgetTranslations, appTranslations]))] });
```

Changing the language re-renders only widgets that notice: for example, `reactive()` widgets
(with `mobxReactivityAdapter`) whose translator reads the language from a MobX observable.
Otherwise, remount the app or reload the page.

## Pitfalls

Most of these come from React Native, which has no browser underneath.

- **HTML elements crash `@loyc/hydra-native`.** React Native renders only its own components, so a
  `<span>`, `<div>` or `<b>` anywhere in the tree throws "View config getter callback for
  component `span` must be a function". That includes elements rendered by third-party npm
  packages. In head-neutral code, write `<m.Span>` (`<m.Span class="b">` looks like `<b>`, and the
  HTML head renders it as `<b>`), `<m.Heading level={1}>` for `<h1>`, and containers such as
  `c.FlexCol` in place of `<div>`, or opt in to HTML-like JSX (`@loyc/hydra/jsx`), which
  converts the JSX of your own files, but not elements made by packages or `createElement`.
  `initUi({ globallyReplaceElementCreation: true })` converts those too, with pitfalls listed
  in `UiSettings`.
- **Use `c.Html` with a `fallback` for HTML-only features.** For example, a floated note becomes
  a right-aligned note under its paragraph: `<c.Html fallback={<c.FlexRow style={{ justifyContent:
  'flex-end' }}>{note}</c.FlexRow>}><div style={{ float: 'right' }}>{note}</div></c.Html>`.
  `isHtmlHead()` tells head-neutral code whether `c.Html` renders its children.
- **A component that returns a bare string needs a text ancestor in `@loyc/hydra-native`.**
  Containers wrap strings supplied directly as children, but cannot reach strings returned by
  child components. Return `<m.Span>Hi</m.Span>`, or put the component inside `m.Span` (or a
  text-valued prop such as `label`).
- **Text among a container's children needs a block to flow as a paragraph.** In a `FlexRow` or
  `FlexCol`, `a <m.Span>b</m.Span> c` is three flex items, in every head, as in CSS. Give the
  container `display: 'block'` to make it one paragraph. The native head recognizes direct
  `m.Span` and native `<Text>` children, including those in fragments and arrays; it cannot join
  text across a custom component, even one that returns `m.Span`.
- **Not supported in `@loyc/hydra-native`:** floats, margin collapsing, `display: inline` (`m.Span`
  is the inline element), line clamping and `@media`. Native ellipses need both
  `whiteSpace: 'nowrap'` and `textOverflow: 'ellipsis'` on the outermost text or the block
  container that supplies its text style. A nested `m.Span` cannot truncate independently of its
  paragraph.
- **A changed `flexBasis` may not move anything in React Native:** in React Native 0.89 on
  Android, a SplitPane pane kept its first width when its `flexBasis` changed (its style said 278,
  its layout stayed at 200). To resize something after it appears, change its `width` or `height`
  instead, as SplitPane now does.
- **Hardware keys on Android:** Menu, Tabs and other widgets handle keys with `onKeyDown`, which
  React Native sends on Android only if the app turns on its experimental feature flag
  `enableKeyEvents`; a ComboBox gets only the soft keyboard's keys.
- **React's version must match React Native's renderer exactly** (React 19.3.0 for React Native
  0.89), or the app fails at startup.

## Running the demos and tests

In the repo root:

```sh
npm install
npm run build
npm run typecheck
npm test
npm run check-load
```

### HTML demo

In the repo root:

```sh
npm run demo
```

You can also double-click `Run-demo.cmd` on Windows, or run `./Run-demo.sh` on macOS or Linux.
The demo runs from the packages' sources, so it needs no `npm run build`.

When it succeeds, visit the address that Vite prints (usually `http://localhost:5173`) in a
browser.

### React Native demo

With Android Studio installed and an emulator created in its Device Manager, run this in the repo
root, on Windows, macOS or Linux (Node 22.18 or later):

```sh
npm run android                  # debug app with Metro, which reloads it as you edit
npm run android -- --release     # release APK, in @loyc/hydra-native/demo/hydra-demo.apk
npm run android -- --avd Pixel_9 # start this emulator
```

Unless a device is already connected, it starts an emulator (if you have several and don't pass
`--avd`, it asks which). Unless you pass `--release`, it then asks whether to build a release
APK. With no answer in 10 seconds, it picks the first AVD and a debug build. It finds the SDK through
`ANDROID_HOME` or Android Studio's default folder, and Java through `JAVA_HOME` or Android
Studio's own Java. You can also double-click `Run-demo-Android.cmd` on Windows, or run
`./Run-demo-Android.sh` on macOS or Linux. Metro stays in the same terminal; when another
checkout's Metro holds port 8081, it uses the next free port. Like the HTML demo, the app runs from the packages' sources (see
`@loyc/hydra-native/demo/scripts/android.mts`). For iOS, run `npx react-native run-ios` inside
`@loyc/hydra-native/demo` on a Mac.

The debug app runs React Native in development mode, which is much slower than the release APK;
to judge speed, use `--release`, ideally on a phone. To install the APK on a phone, either

- turn on USB debugging (tap Settings > About phone > Build number 7 times, then turn on
  Settings > System > Developer options > USB debugging), connect the phone by USB, close the
  emulator (or set `ANDROID_SERIAL` to the phone's serial from `adb devices`) and run
  `npm run android -- --release`, which installs and launches it there; or
- copy `hydra-demo.apk` to the phone and open it there, letting the app you open it with
  install unknown apps.

## Documentation and history

- [docs/design/widgets.md](docs/design/widgets.md) — widget contracts, registries, HTML and React Native head
  details, popups/menus/modals/tabs, layout widgets, and virtualized lists.
- [docs/design/css-engine.md](docs/design/css-engine.md) — the cross-head style language and `StyleEngine`.
- [docs/design/translation.md](docs/design/translation.md) — `t`, translators, translation helpers, and
  TranslationMaps.
- [docs/design/decisions.md](docs/design/decisions.md) — architecture and design decisions for the `@loyc/hydra*`
  redesign.

**History:** The original single-package `holders` library (last released as `5.0.1`) is preserved
at git tag [`v5.0.1`](https://github.com/qwertie/holders/tree/v5.0.1), including its original
[README](https://github.com/qwertie/holders/blob/v5.0.1/readme.md) and source files
([`holders.ts`](https://github.com/qwertie/holders/blob/v5.0.1/holders.ts) and
[`basic-forms.tsx`](https://github.com/qwertie/holders/blob/v5.0.1/basic-forms.tsx)). The
[TypeScript-React Primer](http://typescript-react-primer.loyc.net/tutorial-5.html#example-5-simple-forms)
documents that earlier `holders` library.
