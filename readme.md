# Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

A multi-headed React UI toolkit: write components once against renderer-neutral widget contracts,
and swap **heads** at startup to render them as plain HTML (`@loyc/hydra-html`), Material UI
(`@loyc/hydra-html-mui`), React Native (`@loyc/hydra-native`), a text terminal (`@loyc/hydra-tui`),
or an experimental 3D-backdrop web UI (`@loyc/hydra-html-3d`).

![Hydra HTML demo](@loyc/hydra-html/demo/demo.png)

### Why Hydra?

- **vs `react-native-web` and Tamagui:** those toolkits start from React Native layout primitives
  (`View`, `Text`) and emulate them in the browser. Hydra starts from high-level, data-oriented
  widgets — two-way `Holder<T>` bindings, locale-aware numeric editors with units, validation
  contexts, searchable selects, virtualized lists, split panes, and SVG drawings — and renders
  them natively as HTML, Material UI, React Native, or a text terminal.
- **vs plain MUI (or web-only component libraries):** Material UI is web-only and uses separate
  `value` + `onChange` props on every control. Hydra includes MUI as one swappable head
  (`@loyc/hydra-html-mui`) so the same component code can also run as lightweight HTML, on mobile
  with React Native, or over SSH in a terminal, while keeping form code terse with holders.

## Install

Install the core package plus whichever head your app targets:

```sh
npm install @loyc/hydra @loyc/hydra-html       # plain HTML (React >=18)
npm install @loyc/hydra @loyc/hydra-html-mui @mui/material @emotion/react @emotion/styled
npm install @loyc/hydra @loyc/hydra-native react-native-svg   # React Native >=0.82
npm install @loyc/hydra @loyc/hydra-tui        # terminal / SSH (Node >=22.12, React >=19.3)
```

Optional add-ons: `@loyc/hydra-icons` (1,000 most popular Material icons), `@loyc/hydra-icons-more`
(3,233 more icons), `@loyc/hydra-html-3d` *(experimental)*, and `mobx` + `mobx-react-lite` for
`@loyc/hydra/mobx`. Every package ships both ES modules and CommonJS with TypeScript declarations.

### What needs React?

Components do: every head, `@loyc/hydra/react`, `/jsx` and `/mobx`. Two modules load without React
installed, so that models, tests and server code can use them:

- **`@loyc/hydra`**: holders and the `hold*` helpers, units, parsing and formatting of numbers and
  dates, validation messages, color conversions, and translation.
- **`@loyc/hydra/css`**: the style language, `StyleEngine`, and the compiler to CSS.

Preact is not supported. With `preact/compat` in place of React, most of the HTML head works, but
`onContextMenu` handlers fail, as do some details of InfoTips and of focus in dialogs. The native and
terminal heads need React itself.

## Quick start

Most fields take 1–4 lines of code. Changing `htmlHead` to `htmlMuiHead`, `nativeHead`, or
`tuiHead` renders the exact same `TankForm` in another renderer:

```tsx
import { holdProps, Unit } from '@loyc/hydra';
import {
  c, e, initUi, m, makeReactiveState, reactive, simpleReactivityAdapter,
} from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html'; // or htmlMuiHead, nativeHead, tuiHead

initUi({ heads: htmlHead, reactivity: simpleReactivityAdapter }); // or mobxReactivityAdapter

const cubicMeters = new Unit('m³', 1, { decimals: 2 });
const liters = new Unit('L', 1000, { decimals: 0 });
const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });

class Tank {
  name = 'Tank 7';
  volume = 1.5;         // stored in m³
  temperature = 293.15; // stored in K
  fillPercent = 40;
  shape: 'cylinder' | 'sphere' | 'box' = 'cylinder';
  alarms = true;
  units: Unit = liters;
}

const tank = makeReactiveState(new Tank());

export const TankForm = reactive(function TankForm() {
  const t = holdProps(tank, [
    'name', 'volume', 'temperature', 'fillPercent', 'shape', 'alarms', 'units',
  ]);
  return (
    <c.FlexCol gap={10}>
      <e.TextBox label="Name" value={t.name} tooltip="Shown on the site map"/>
      <e.NumberBox
        label="Volume" value={t.volume} unit={t.units.get()} min={0}
        atEnd={
          <e.Select value={t.units} options={[liters, cubicMeters]}
                    optionLabel={u => u.suffix} labelPlacement="none" label="Volume unit"/>
        }/>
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

Render `<TankForm/>` in your app's usual entry point — `createRoot(el).render(<TankForm/>)` on the
web, as your React Native root component, or `await renderTui(<TankForm/>, { input: process.stdin,
output: process.stdout })` in a terminal.

## Core concepts

### 1. Heads and widget registries

`initUi({ heads })` populates four registries exported from `@loyc/hydra/react`:

| Registry | Role | Examples |
|---|---|---|
| `e` (editors) | Value editors bound to `Holder<T>` | `TextBox`, `NumberBox`, `Slider`, `Select`, `ListBox`, `ComboBox`, plus plain date/color widgets (`@loyc/hydra/react/plain`) |
| `c` (containers) | Layout, overlays, and HTML escape hatch | `FlexRow`, `FlexCol`, `Div`, `Grid`, `GridRow`, `SplitPane`, `Scroller`, `Tabs`, `Modal`, `Popup`, `Html` |
| `m` (misc) | Buttons, text, menus, icons, and drawing surfaces | `Button`, `Field`, `Span`, `Heading`, `Icon`, `Svg`, `Menu`, `Link`, `Image`, `ProgressBar` |
| `s` (SVG) | Portable vector elements inside `<m.Svg>` | `G`, `Path`, `Circle`, `Rect`, `Text`, `LinearGradient`, `ClipPath` |

Widgets share data-oriented prop contracts (so editors for the same type, such as `e.NumberBox` and
`e.Slider`, are interchangeable), non-colliding head-specific `*Extras` props (such as `htmlInput`
or `nativeTextInput`), standard `role` / `aria-*` accessibility props, head-neutral dialogs
(`useMessageBox()`), and subtree contexts (`LabelPlacementContext`, `TooltipModeContext`,
`ReadOnlyContext`, `IssuesContext`). See [docs/design/widgets.md](docs/design/widgets.md) for the
full catalog.

### 2. Head-neutral UI, grids, and HTML-like JSX

Non-HTML heads cannot render raw tags like `<span>`, `<div>`, or `<table>`. Head-neutral components
use `<m.Span>` (e.g. `<m.Span class="b">`), `<m.Heading level={2}>`, `<c.Div>`, and `<c.Grid>` /
`<c.GridRow>` for columnar layouts. If you prefer HTML tags, opt in to `"jsxImportSource":
"@loyc/hydra/jsx"`, which compiles `<b>`, `<div>`, `<p>`, `<h1>`–`<h6>`, `<a>`, `<img>`,
`<progress>`, and `<table>`/`<tr>`/`<td>`/`<th>` (including `colSpan`) directly into the
corresponding Hydra widgets. When you genuinely need a browser-only feature such as CSS floats or
an `<iframe>`, wrap it in `<c.Html fallback={...}>` and check `isHtmlHead()` when needed.

See the [Head-neutral UI & Grids guide](docs/head-neutral.md).

### 3. Holders

Instead of threading separate `value` and `onChange` callbacks through every component layer:

```tsx
// Before: separate value + onChange
<Slider value={props.cacheSize} onChange={v => props.onCacheSizeChanged(v)} min={1} max={20}/>

// With Hydra holders: one two-way binding
<e.Slider value={props.cacheSize} min={1} max={20}/>
```

A `Holder<T>` is a `{ get(), set(v), $name? }` bundle (`HolderGet<T>` omits `set` to make an
editor read-only automatically). Create holders with `useHeldState()` for React state,
`holdProp()` / `holdProps()` / `holdAllProps()` for model objects, `holdTree()` for nested
objects with automatic dotted `$name` paths, and `holdWithUnit()` for unit conversion.

See the [Holders guide](docs/holders.md).

### 4. Cross-head styling

Every head understands the same camelCase style language in `@loyc/hydra/css`, with widget/part/state
selectors, `&` nesting, `extends`, CSS custom properties (`--h-*`), and cascade layers:

```tsx
import { m } from '@loyc/hydra/react';

m.installTheme({
  '*': { '--h-accent': '#0a66c2', '--h-label-width': '11em' },
  Button: { borderRadius: 6, '&:hover': { opacity: 0.9 } },
  TextBox: { '&:invalid frame': { borderColor: 'var(--h-error)' } },
});
```

Browser heads compile themes to native CSS `@layer` rules (without bundling `StyleEngine`), while
`@loyc/hydra-native` and `@loyc/hydra-tui` evaluate the same rules with `StyleEngine`.

See the [Styling guide](docs/styling.md).

### 5. Events, SVG drawings, icons, and lists

- **Head-neutral events:** every widget accepts DOM-style pointer, click, context-menu (including
  touch long press), wheel, keyboard, focus, and multi-touch handlers with capture-phase variants
  and `event.currentTarget.setPointerCapture()` across every head.
- **SVG drawings and icons:** draw inside `<m.Svg>` using the `s` registry with inline gradients
  (`linearGradient()`, `radialGradient()`), style-sheet-driven `part` / `partStates` colors via
  `currentColor`, and viewBox hit testing (`ref` -> `DrawingHandle`). Render Material icons in any
  head (including terminal text/emoji in TUI) with `<m.Icon>` and `@loyc/hydra-icons`.
- **Lists, searchable selects, and combo boxes:** `e.ListBox` virtualizes lists over 100 items with
  measured variable row heights and supports single or `multiple` selection; `e.Select` adds ranked
  search automatically above 20 options (or with `searchable`); `e.ComboBox` pairs free-text entry
  with filtered suggestions.

See the [Events, SVG & Icons guide](docs/events-and-svg.md) and the [Lists guide](docs/lists.md).

### 6. Validation, units, translation, and reactivity

- **Units:** `Unit` converts linearly between stored base units and display units
  (`display = base * factor + offset`), derives ratio/product units (`over()`, `times()`), and
  plugs straight into `e.NumberBox` (with locale-aware parsing) and `e.Slider`.
- **Validation:** editors show errors and warnings from `parse`, `value.set`, a direct `messages`
  prop, or `IssuesContext` (matched by `Holder.$name` and `<IssueScope prefix="...">`).
- **Translation:** built-in widget phrases go through `t()`, which works with any third-party i18n
  library (such as i18next) or Hydra's `TranslationMap`s, with `widgetTranslations` in 8 languages.
- **Reactivity:** `dummyReactivityAdapter` is the default (standard React state / `useHeldState`).
  Opt into `simpleReactivityAdapter` (zero-dependency `box()` / `makeReactiveState()` tracking) or
  `mobxReactivityAdapter` (`@loyc/hydra/mobx`) via `initUi({ reactivity })`.

See the [Units, Validation & Reactivity guide](docs/validation-units-reactivity.md) and the
[Translation guide](docs/translation.md).

### 7. Extending Hydra

Override single widgets by passing a partial head to `initUi({ heads: [htmlHead, { e: { TextBox:
MyTextBox } }] })`. Build a custom web head without bundling unused HTML controls by extending
`htmlStructureHead` (as `htmlMuiHead` does) or `htmlHead` (as `html3dHead` does), or implement a
new `Head` from scratch using core's behavior hooks and `test-kit/headConformance.tsx`.

See the [Extending Hydra guide](docs/extending-hydra.md).

## Packages

| Package / subpath | Role |
|---|---|
| `@loyc/hydra` | Works without React: `Holder<T>`, `hold*` helpers, `Unit`, number parsing/formatting, `Message` / `ValidationIssues`, and translation (`t`, `makeTranslator`, `widgetTranslations`). |
| `@loyc/hydra/react` | Widget contracts, `e`/`c`/`m`/`s` registries, `initUi()`, contexts, `useHeldState`, `reactive()`, `dummyReactivityAdapter`, `simpleReactivityAdapter`, `MessageBox`, and head-neutral hooks. |
| `@loyc/hydra/react/plain` | Registers all plain composite widgets (`DateBox`, `TimeBox`, `DateTimeBox`, color pickers) lazily; individual modules (`@loyc/hydra/react/dateBox`, etc.) are also importable directly. |
| `@loyc/hydra/css` | Works without React: cross-head style language types, `compileStyleSheets()` / `compileNodeStyle()` for browser heads, and `StyleEngine` for non-browser heads. |
| `@loyc/hydra/mobx` | `mobxReactivityAdapter` for MobX + `mobx-react-lite`. |
| `@loyc/hydra/jsx` | Optional JSX runtime (`"jsxImportSource": "@loyc/hydra/jsx"`) turning HTML-like tags (`<b>`, `<div>`, `<table>`, etc.) into Hydra widgets. |
| `@loyc/hydra-html` | HTML head (`htmlHead` and `htmlStructureHead`), compiled to CSS `@layer` rules. Requires React `>=18`. |
| `@loyc/hydra-html-mui` | Material UI 9 head (`htmlMuiHead`), built on `htmlStructureHead` and themed by MUI `ThemeProvider`. Requires `@mui/material >=9.6` and Emotion. |
| `@loyc/hydra-html-3d` | *Experimental* 3D-backdrop head (`html3dHead`, `<Stage3d>`): Three.js lit bump-mapped backdrops, bezel lights, parallax, and leaning split panes over `@loyc/hydra-html`. |
| `@loyc/hydra-native` | React Native head (`nativeHead`), styled by `StyleEngine`. Requires React `>=19`, React Native `>=0.82` (New Architecture), and `react-native-svg`. |
| `@loyc/hydra-tui` | Terminal head (`tuiHead`, `renderTui`) for Node.js `>=22.12` (including over SSH), with mouse, hover, and joined box-drawing borders. Requires React `>=19.3`. |
| `@loyc/hydra-icons` | The 1,000 most popular Material Icons / Material Symbols as per-icon path modules (`IconData`) for `m.Icon`. |
| `@loyc/hydra-icons-more` | The remaining 3,233 Material Icons / Material Symbols in the same per-icon format. |

## Pitfalls

Most pitfalls arise when targeting `@loyc/hydra-native`, which has no browser DOM underneath:

- **Raw HTML elements crash `@loyc/hydra-native`.** Any `<span>`, `<div>`, or `<b>` (including from
  third-party packages) throws a missing view-config error. Use Hydra widgets (`m.Span`,
  `m.Heading`, `c.Div`, `c.Grid`) or `@loyc/hydra/jsx`, and wrap DOM-only features in
  `<c.Html fallback={...}>` (see [Head-neutral UI](docs/head-neutral.md)). Some third-party
  components can be translated without changing them: see
  [Third-party components](https://hydra.loyc.net/third-party-components).
- **A component returning a bare string needs a text ancestor in `@loyc/hydra-native`.** Containers
  wrap direct string children, not strings returned by child components — return `<m.Span>Hi</m.Span>`
  or render inside `m.Span`.
- **Inline text in flex containers does not merge into one paragraph.** In `c.FlexRow` or
  `c.FlexCol`, `a <m.Span>b</m.Span> c` produces three flex items in every head. Use `<c.Div>`
  (or `display: 'block'`) for flowing text; native joins direct `m.Span` / `<Text>` children
  (including fragments and arrays), not text hidden behind a custom wrapper component.
- **Unsupported CSS in `@loyc/hydra-native`:** floats, margin collapsing, `display: 'inline'` (use
  `m.Span`), line clamping, and `@media`. Ellipses require both `whiteSpace: 'nowrap'` and
  `textOverflow: 'ellipsis'` on the outermost text or block container; nested `m.Span`s cannot
  truncate independently.
- **Changing `flexBasis` after mount may not resize on Android React Native** (observed in RN
  0.89): animate or update `width` / `height` instead, as `c.SplitPane` does.
- **Hardware keys on Android:** keyboard navigation (`onKeyDown` in `Menu`, `Tabs`, etc.) requires
  React Native's experimental `enableKeyEvents` flag on Android; `e.ComboBox` otherwise receives
  only soft-keyboard keys.
- **React and React Native versions must match exactly** (e.g. React 19.3.0 for RN 0.89), or the
  app fails at startup.

## Guides, contributing, and history

- **Guides:** [Holders](docs/holders.md) · [Head-neutral UI & Grids](docs/head-neutral.md) ·
  [Styling](docs/styling.md) · [Events, SVG & Icons](docs/events-and-svg.md) · [Lists](docs/lists.md) ·
  [Units, Validation & Reactivity](docs/validation-units-reactivity.md) ·
  [Translation](docs/translation.md) · [Extending Hydra](docs/extending-hydra.md)
- **Running demos and tests:** see [CONTRIBUTING.md](CONTRIBUTING.md) for the HTML, MUI, 3D, TUI,
  and Android / iOS demos, workspace builds, and icon regeneration.
- **Architecture & design notes:** [widgets.md](docs/design/widgets.md) ·
  [css-engine.md](docs/design/css-engine.md) · [translation.md](docs/design/translation.md) ·
  [tui-head.md](docs/design/tui-head.md) · [decisions.md](docs/design/decisions.md)
- **Migrating from `holders` 5.0.1:** `holders` 5.0.1 (preserved at git tag
  [`v5.0.1`](https://github.com/qwertie/holders/tree/v5.0.1)) was split into the `@loyc/hydra*`
  packages. `Holder<T>` and `hold*` moved to `@loyc/hydra`, `useHeldState` moved to
  `@loyc/hydra/react`, and the components from `basic-forms.tsx` became the `e`/`c`/`m` registries
  populated by `initUi({ heads: htmlHead })` from `@loyc/hydra-html`.

## License

Hydra's code is under the [MIT License](LICENSE). Material icon path data bundled in
`@loyc/hydra` (`src/react/icons.ts`), `@loyc/hydra-icons`, and `@loyc/hydra-icons-more` is derived
from Google's Material Icons and Material Symbols under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
