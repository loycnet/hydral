---
title: Why Hydral is Awesome
---

# Why Hydral is Awesome

What sets Hydral apart from other React UI libraries, followed by a closer look at testing screens
as text and subtle UI details that other libraries often get wrong.

## At a glance

- **One component, five heads.** Render the same high-level widgets as plain HTML
  (`@loyc/hydral-html`), Material UI 9 (`@loyc/hydral-html-mui`), React Native 0.82+
  (`@loyc/hydral-native`), a text terminal over SSH (`@loyc/hydral-tui`), or HTML with a 3D
  backdrop (`@loyc/hydral-html-3d`, experimental) — and even swap heads at runtime while keeping
  your model state.
- **Tests read the screen as text.** Render shared components in memory with `renderForTest`,
  inspect the laid-out screen as a string, and send keys, pastes, and clicks without a browser or
  screenshots. [See below](#test-a-screen-as-text).
- **A form and its head in under 10 KiB** minified and gzipped, without React — measured by a
  test. Pick individual widgets, use [partial heads](minimizing-bundle-size.mdx#partial-heads) that include
  interaction-time dependencies automatically, or load heavier widgets later with
  [`htmlLazyHead`](minimizing-bundle-size.mdx#loading-the-larger-widgets-later). [Minimizing bundle size](minimizing-bundle-size.mdx).
- **One prop binds a field (`Holder<T>`).** Pass `value={h.address.city}` instead of wiring
  `value` and `onChange` pairs through every layer. `holdTree(model)` creates lazy cached proxies
  (cheap enough to call on every render) whose `$name` is the dotted path; passing a getter-only
  `HolderGet<T>` makes any editor read-only automatically. [Holders](guides/holders.md).
- **Type-based editor aliases (`e.Boolean`, `e.Number`, `e.Choice`, ...).** Components can request
  an editor by value type, and the app chooses the widget in `initUi` — even conditionally on
  props (such as `e.Slider` when `min` and `max` are given, `e.NumberBox` otherwise).
  [Aliases](/components/aliases).
- **Built-in `Unit` conversion and locale-aware numbers.** Store base units (`m³`, Kelvin) in your
  model while displaying and parsing user-facing units (`L`, `°C`, `L/h`) with `Unit`,
  `unit.over()`, `unit.times()`, `displayRange`, and strict locale parsing.
  [Units](guides/validation-units-reactivity.md#units-and-numbers).
- **Shared validation across heads.** Editors show their own `parse` or `holder.set()` error
  first, otherwise the most severe `Message` from `messages` or `IssuesContext` (matched by
  `Holder.$name` and `<IssueScope prefix="...">`), preferring `shortMessage`. See
  [validating a nested form](guides/holders.md#validating-a-nested-form).
- **Date, time, and color pickers work in every head.** `e.DateBox`, `e.TimeBox`, `e.DateTimeBox`,
  and `e.ColorSelect` are composed from registry widgets, so one implementation serves HTML, MUI,
  React Native, and terminals — and bundles only when imported.
- **Run simple third-party HTML components on mobile and in terminals.** Redirecting
  `react/jsx-runtime` to `@loyc/hydral/jsx` in Metro, Node.js, or a terminal Vite build lets
  components that use basic HTML tags (such as `datatable-tree`) run without changing their source,
  while web builds render real HTML. [Third-party components](third-party-components.mdx).
- **Bring your own reactivity — and use core without React.** Works with plain React state
  (`useHeldState`), a zero-dependency `simpleReactivityAdapter`, MobX (`@loyc/hydral/mobx`), or
  Legend-State. `@loyc/hydral` and `@loyc/hydral/css` load [without React](getting-started.md#what-needs-react),
  and the HTML and 3D heads run on React 18+ and Preact 10 & 11.
  [Reactivity](guides/validation-units-reactivity.md#reactivity).
- **One TypeScript-checked style language, no `StyleEngine` on the web.** Write themes and nested
  inline styles (`&:hover`, widget/part selectors, `--h-*` variables, `color-mix()`, `0xTTRRGGBB`
  color numbers) once. `@loyc/hydral-html` ships pre-compiled CSS in `@layer hydral-head` (apps
  using plain CSS can drop the ~2 KiB style compiler); native and terminal heads run `StyleEngine`.
  [Styling](guides/styling.md).
- **Opt-out translations across heads and widget libraries.** Whole heads translate Hydral's
  phrases into eight languages besides English automatically (~2.5 KiB), and third-party Hydral
  libraries register theirs via `addDefaultTranslations` — while apps can override any phrase
  (such as via i18next) or opt out with `htmlHeadWithoutTranslations`.
  [Translation](guides/translation.md).
- **Portable events, hit-testable SVG, and per-icon Material paths.** Every widget accepts
  DOM-style pointer, capture, keyboard, and context-menu handlers where the platform produces them.
  `<m.Svg>` adds inline `linearGradient()`/`radialGradient()`, styleable `part`s, and viewBox
  `hitTest()`/`getScreenCTM()` in HTML, MUI, 3D, and React Native (with `fallback` in terminals).
  `@loyc/hydral-icons` splits 1,000 popular Material icons (+ 3,233 in `-more`) into per-icon
  path modules with terminal character fallbacks. [Events, SVG, and icons](guides/events-and-svg.md).
- **Interactive terminal UI over SSH.** `@loyc/hydral-tui` quantizes pixel style sheets into
  10×20 px cells via Yoga, renders translucency and group `opacity`, supports mouse, hover,
  drag-to-select, OSC 52 clipboard (with a Copy Aid fallback for terminals like VTE and PuTTY),
  keyboard Pointer Mode (`F8`) for non-focusable click targets, and concurrent SSH sessions
  sharing a head and language — plus `npx @loyc/hydral-tui` to inspect any terminal.

For platform constraints (mainly React Native's lack of a DOM), see [Pitfalls](pitfalls.md).

## Test a screen as text

Render any shared Hydral component in memory with the terminal head. A test, a developer, or a
coding agent can read the entire laid-out screen as a string, search it, and send keys, pastes, or
clicks — no browser, terminal window, or screenshot is needed. Use Node.js 22.12+ with React 19.3
and `@loyc/hydral-tui`.

```tsx
import { holdValue } from '@loyc/hydral';
import { e, initUi } from '@loyc/hydral/react';
import { renderForTest, tuiHead } from '@loyc/hydral-tui';
import assert from 'node:assert/strict';

initUi({ heads: tuiHead });
const name = holdValue('');
const page = await renderForTest(<e.TextBox label="Name" value={name} autoFocus/>,
                                 { columns: 40, rows: 5 });
try {
    await page.type('Ada');
    console.log(page.screen());
    assert.ok(page.screen().includes('Ada'));
    assert.equal(name.get(), 'Ada');
} finally {
    page.app.exit();
}
```

Use `page.lines()` for individual rows, `await page.press('Tab', 'Enter')` for keys,
`await page.paste(text)` for pasted input, and `await page.click(column, row)` for a cell
(zero-based coordinates). After changes outside those actions, call `await page.settle()`.

This exercises the real terminal rendering of your shared components. Keep browser and device
tests for platform layout, accessibility, and gestures, and run different heads in separate test
modules so their registries stay isolated.

## Subtle details Hydral gets right

### Editing

- **External updates appear inside a focused text box.** Inputs that buffer typed text in local
  state often ignore model updates while focused, leaving stale text behind when a form resets or
  a chat prompt clears after sending. Hydral keeps raw typed text while focused so reformatting
  does not move the caret, until the stored value changes — then it discards the draft and parse
  error and displays the new value.
- **External changes are checked by value, not formatted text.** Buffered inputs that compare
  formatted strings miss an external update when two values display identically (such as `1.21`
  and `1.23` both shown as `1.2`), overwriting the external edit on confirmation. Hydral compares
  stored values with `Object.is` (or a caller-supplied `equals`), and date/time editors compare
  timestamps through their codec so getters returning fresh `Date` instances do not clobber typing.
- **Unparseable text stays editable, Escape reverts, and locale parsing is strict.** Browser
  `<input type="number">` returns `""` for invalid input and hides parse errors, while `parseFloat`
  silently reads `"1,5"` as `1` or ignores trailing text. Hydral keeps invalid text in the box with
  an inline error while focused, reverts on Escape (or on blur unless `keepBadText` is set), shows
  errors thrown by `holder.set()`, and rejects ambiguous locale separators.
- **Scrolling a form does not change a `NumberBox`.** Browser `<input type="number">` (and
  wrappers that leave wheel events enabled) alters a focused number when the user scrolls the
  page. Hydral leaves the mouse wheel to scrolling and attaches diagonal split `+`/`−` stepper
  buttons whenever `step` is set, with accelerating repeat while held.
- **One `preview` contract across every editor.** Other libraries either call `onChange` on every
  pointer move (polluting undo history and recent-color lists) or add one-off props to only some
  controls (such as MUI's `Slider.onChangeCommitted`). Every Hydral editor takes
  `preview(value, isBeingSet, props)`: unconfirmed drags, held steps, keystrokes, and highlighted
  rows in a searchable `e.Select` go to `preview`, `value.set` runs only on confirmation, and
  cancelling previews the original value back.

### Choosing and navigating

- **One tab stop per field drop-down, with focus kept in the field.** Many pickers (such as MUI X
  date pickers and native `<input type="date">`) add an extra focusable toggle button beside the
  input, or let focus leave a popup without closing it. In `e.DateBox`, `e.TimeBox`,
  `e.DateTimeBox`, `e.ColorSelect`, `e.ComboBox`, and searchable `e.Select`, the toggle button is
  not a tab stop (`focusable={false}`), `ArrowDown`/`Alt+ArrowDown` opens the popup, arrow and
  PageUp/PageDown keys navigate the popup via `aria-activedescendant` (leaving Home, End, and
  typing in the field, and stopping at list ends instead of scrolling the page), and Tab, Escape,
  or focus loss closes it.
- **Unlisted stored values stay visible in `e.Select`.** React's `<select>` shows the first
  enabled option as if it were stored when the value is absent from the list, and MUI `Select`
  renders blank with a warning. Hydral's `e.Select` shows any non-empty unlisted value in the list
  so legacy or external data is neither hidden nor misreported.
- **An undefined `e.Slider` does not pretend to be at `min`.** HTML `<input type="range">` and
  most JavaScript sliders coerce `undefined` to `min` or the midpoint, making an unset field look
  configured. Hydral draws an undefined `e.Slider` with no thumb and no unit, announces `"(None)"`
  to screen readers, and stores `min` when clicked at the start.
- **Swapping an alias cannot silently break props or drop `"(None)"`.** An editor behind an alias
  such as `e.Choice` or `e.String` may ignore a prop only if users can still see and store the
  same values: `e.String` rejects `isPassword` (which `e.TextArea` would show in plain text), and
  `e.Select`, `e.ListBox`, `e.RadioGroup`, and `e.SegmentedControl` all honor `noneLabel` and
  `noneValue`. `e.ListBox` renders its `"(None)"` row separately at index `-1` without copying
  your array or shifting item indices.
- **Virtualized variable-height lists keep the keyboard cursor mounted.** Virtualizers that mount
  only viewport rows can unmount the focused row on scroll, while `IntersectionObserver`-based
  lists often retain every row ever shown. `e.ListBox` auto-virtualizes above 100 items, tracks
  measured row heights in a Fenwick tree (`O(log n)`), and always renders the cursor row
  ([Lists](guides/lists.md)).

### Types, styles, and state

- **Compile-time checks on holder writes and `noneValue`.** TypeScript checks object methods
  bivariantly, letting naive binding interfaces accept a `Holder<number>` in a string input or a
  `"(None)"` option that writes `undefined` into a `Holder<string>`. Hydral types `Holder.set` as
  a function property with a `this` receiver (preventing unsafe write widening and detached
  `const { set } = holder; set(v)` calls), requires `parse` on `e.TextBox` and `e.ComboBox` unless
  the holder accepts every string, and uses `NoneOptionProps<T>` so `noneLabel` requires an
  explicit `noneValue` whenever `T` excludes `undefined`.
- **Typo-checked nested styles.** CSS-in-JS object types with loose string index signatures
  silently accept `{ colr: 'red' }`. Hydral requires `&` in nested selector keys (`'&:hover'`,
  `'& frame'`), so TypeScript flags misspelled style properties at compile time.
- **Plain CSS overrides defaults without `!important`.** `@loyc/hydral-html` puts its default
  styles in `@layer hydral-head` and each `m.installTheme()` call in a higher cascade layer, so
  unlayered rules in your CSS files override defaults regardless of selector specificity (flat
  `style` props remain inline).
- **Synchronous `useHeldState` with safe function storage.** Unlike React's `useState` — where
  `setState(fn)` invokes `fn` as an updater and reading the variable on the next line sees the
  previous value — `useHeldState`'s `set()` updates `get()` immediately and stores function values
  without calling them.
- **Automatic MobX actions and predictable `initUi`.** Installing `mobxReactivityAdapter` wraps
  writes from `holdProp`, `holdProps`, and `holdTree` in MobX actions automatically, avoiding
  strict-mode warnings. Calling `initUi({ heads })` replaces everything earlier heads provided
  without removing library widgets registered via `setRegistryDefaults`.

### Layout and terminals

- **Nested editors drop their own frame.** An editor placed inside another editor's `atEnd` (such
  as a unit `e.Select` inside `e.NumberBox`) suppresses its inner border automatically in the HTML,
  MUI, and native heads.
- **Overlapping `c.SplitPane`s never trap the covered pane.** On narrow screens, Hydral keeps at
  least `minSize` (up to a third of the container) of the covered pane visible so users can click
  it forward, and tracks `lastResized` so switching focus does not move the divider.
- **Closing the active tab selects its neighbor.** `c.Tabs` moves selection to an adjacent tab
  automatically when the active tab closes, unless `onClose` returns `false`.
- **Stray `console.log` calls do not scramble terminal screens.** While a `@loyc/hydral-tui`
  session draws on stdout/stderr, it captures console output (keeping head and tail calls by
  default) and prints it after restoring the terminal on exit, even if teardown throws.
- **Terminal popup borders join only lines they visually touch.** In `@loyc/hydral-tui`, a popup's
  border joins only page lines of similar color that meet its edge, avoiding stray `┼` arms inside
  popups, and `scrollPadding` keeps surrounding rows visible when scrolling focused elements into
  view.
