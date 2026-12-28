---
title: Why Hydral (is Awesome)
---

# Why Hydral is Awesome

- **Write Once Run Anywhere.** Making a terminal app? You get a graphical front end for free! 
  Writing a mobile app? You get a web app for free! Writing a desktop or web app? You get a 
  terminal version for free! Want a cooler-looking UI for demos? Try the 3D head and its "okay
  I guess" built-in procedural background textures!
- **One-liners all over the place:** Thanks to `Holder<T>`, you never have to write `onChange` 
  properties, and Hydral widgets offer all the key features to make your JSX short:

    ~~~tsx
        <e.RadioGroup label="Shape" value={item.shape} list={['Ball', 'Cube', 'Cone', 'Pyramid']}/>
        <e.Slider label="Price" value={item.price} tooltip="In US Dollars" min={0} max={999} unit="$"/>
    ~~~

  See [Holders](guides/holders.md).
- **Shared validation across heads.** You can inform a widget of warnings and errors indirectly
  through separate validation code using `IssuesContext`, or directly by throwing exceptions 
  from your string parser or `Holder` setter. See [validating a nested form](guides/holders.md#validating-a-nested-form).
- **Small UIs can be small.** The defaults won't give you tiny apps, but if you need small
  you can get it, e.g. 10 KiB min/gzipped, not including React/Preact, for a small form (see 
  [Minimizing bundle size](minimizing-bundle-size.mdx)).
- **Tests can see the screen as text.** Render UIs as plain text and your AI agents will thank
  you for all the token savings! Use `renderForTest`, inspect the laid-out screen as a string, 
  and send keys, pastes, and clicks without a browser or screenshots. [See below](#test-a-screen-as-text).
- **Type-based editor aliases (`e.Boolean`, `e.Number`, `e.Choice`, ...):** Don't even worry
  about picking widgets. It should be straightforward to generate UIs from whatever type 
  information you have lying around, and you can choose conditionally on props (such as 
  `e.Slider` when `min` and `max` are given, `e.NumberBox` otherwise). See [Aliases](/components/generic).
- **Render HTML/CSS and ordinary React components in terminals (including SSH) and React Native.**
  Redirecting `react/jsx-runtime` to `@loyc/hydral/jsx` in Metro, Node.js, or a terminal Vite 
  build lets components that use basic HTML tags and basic CSS (e.g. `datatable-tree`) run
  without changing their source code, while web builds still render real HTML. Hooks are provided 
  so your agents can figure out how to support more HTML and CSS as needed. 
  See [Third-party components](third-party-components.mdx).
  - For terminal output, `@loyc/hydral-tui` quantizes pixel style sheets into 10×20 px cells via 
    Yoga, renders translucency and group `opacity`, supports mouse, hover, drag-to-select, OSC 52
    clipboard (with a Copy Aid fallback for terminals like VTE and PuTTY), keyboard Pointer Mode 
    (`F8`) for non-focusable click targets, and concurrent SSH sessions sharing a head and 
    language — plus `npx @loyc/hydral-tui` will tell you fun facts about your terminal.
- **Date, time, and color pickers work in every head.** `e.DateBox`, `e.TimeBox`, `e.DateTimeBox`,
  and `e.ColorSelect` are composed from registry widgets, so one implementation serves HTML, MUI,
  React Native, and terminals — and bundles only when imported.
- **Bring your own reactive state management, or not.** Works with plain React state
  (`useHeldState`), a zero-dependency `simpleReactivityAdapter`, MobX (`@loyc/hydral/mobx`), or
  Legend-State; see [Reactivity](guides/validation-units-reactivity.md#reactivity).
- **Material icons.** I had the two-tone Material Icons set combined with newer one-tone Material 
  Symbols that lack two-tone versions, then had two libraries created for the top 1000 icons 
  ([@loyc/hydral-icons](https://www.npmjs.com/package/@loyc/hydral-icons)) and for the other 76%
  ([@loyc/hydral-icons-more](https://www.npmjs.com/package/@loyc/hydral-icons-more)). Each icon 
  stores up to two characters to represent the icon in a terminal, and an emoji if applicable.
- **Portable events.** Every widget accepts DOM-style pointer, capture, keyboard, and context-menu
  handlers where the platform produces them.
- **Hit-testable SVG.** `<m.Svg>` adds inline `linearGradient()`/`radialGradient()`, styleable 
  `part`s, and viewBox `hitTest()`/`getScreenCTM()` in HTML, MUI, 3D, and React Native (with 
  `fallback` in terminals). See [Events, SVG, and icons](guides/events-and-svg.md).
- **Thoughtful support for third-party libraries.** I doubt it's perfect, but we gave some 
  thought to how components and translations would compose with the main library; see 
  [Writing Components in Libraries](/extending/writing-components). By "we" I mean me, Opus 5.5/5.6,
  GPT Sol and Neon. You can [make new heads](/extending/building-heads) too.
- **Built-in `Unit` conversion and locale-aware numbers.** Store base units (`m³`, Kelvin) in your
  model while displaying and parsing user-facing units (`L`, `°C`, `L/h`) with `Unit`,
  `unit.over()`, `unit.times()`, `displayRange`, and strict locale parsing.
  [Units](guides/validation-units-reactivity.md#units-and-numbers).
- **Some parts are React-independent.** For example, `Holder<T>` and `Unit` don't depend on
  React. What, you may ask, is the point of pointing this out? It's that I was writing code 
  1991, sonny, I've tried to be thoughtful about how I structure this, so it ain't just slop
  although there is a lot of slop in it and I will have missed some things due to time constraints.
  I'm writing this on Christmas Day after shooing my kids away so I hope you like.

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
  border joins only page lines that meet its edge and stand out about as much as it does, avoiding
  stray `┼` arms inside popups, and `scrollPadding` keeps surrounding rows visible when scrolling
  focused elements into view.
