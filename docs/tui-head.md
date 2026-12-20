# The terminal head (`@holders/tui`): design draft

Status: draft for review (2026-12-20). Nothing here is built yet. Decisions that need the user are
marked **(open)**; the rest were decided without asking and can be revisited.

`@holders/tui` renders the widgets in a text terminal, from Node.js 24, including over SSH. It is a
fifth head beside `@holders/html`, `@holders/html-mui`, `@holders/html-3d` and `@holders/native`:
head-neutral code (`<e.TextBox label="Name" value={t.name}/>`) shows up in a terminal unchanged.

```tsx
import { initUi } from '@holders/core/react';
import { renderTui, tuiHead } from '@holders/tui';

initUi({ heads: tuiHead });
const app = await renderTui(<TankForm/>, { input: process.stdin, output: process.stdout });
await app.exited; // after app.exit(), or Ctrl+C when nothing handles it
```

## S1. What "over SSH" asks of the design

Over SSH the program runs on the server, and the terminal emulator (Windows Terminal, iTerm2,
PuTTY...) runs on the user's machine. Everything travels in-band as bytes: the screen as text and
escape sequences, and keys, mouse events and terminal replies as escape sequences. So:

- **Bandwidth and latency matter.** The head keeps the previous frame and sends only the cells that
  changed, with as few color and cursor-movement sequences as it can, wrapped in synchronized
  output (DEC mode 2026) so that terminals that support it never show half a frame.
- **Capabilities must be asked, not looked up.** `COLORTERM` (which says a terminal has 24-bit
  color) is usually not forwarded by SSH, and `TERM` often says `xterm-256color` whatever the
  terminal is. At startup the head sends queries (the background color, kitty keyboard support,
  24-bit color) followed by a "device attributes" request that every terminal answers, so it knows
  when to stop waiting for the others. That is why `renderTui` is async.
- **Input arrives split and late.** A key's escape sequence may arrive in two packets, so the input
  parser keeps partial sequences and resolves a lone Escape after a short timeout.
- **One process may serve many terminals.** `renderTui` takes any pair of streams plus a size, so
  an app can serve its UI from an SSH server built with the `ssh2` package, one root per connection
  (the way Charm's Wish serves Go TUIs). Therefore nothing about a terminal is global: each root has
  its own size, capabilities, focus, overlays and style engine (its viewport differs). I assume
  this is wanted; it costs little if designed in from the start.

## S2. Findings about terminals that change the plan

**F1. Terminals do report hover.** xterm's mouse mode 1003 ("any-event tracking") reports the
mouse moving with no button held, and mode 1006 (SGR) reports it with exact coordinates and button
releases. A survey dated 2026-09 (terminfo-dev) lists 1003 as supported by iTerm2, Terminal.app,
kitty, Ghostty, WezTerm, Alacritty, VS Code (xterm.js) and Warp; as far as I know VTE (GNOME
Terminal) has it too; a third-party test suite says Windows Terminal sends bare movement in mode 1003, which
I will verify on this PC. PuTTY's own records disagree about whether 0.79 added it. Since the
escape sequences travel in-band, hover works over SSH wherever the user's terminal has it. The
head should still emulate hover (S6), because some terminals and multiplexers lack mode 1003, and
because of keyboard users.

**F2. Terminals do have bold and italic.** SGR 1 (bold), 3 (italic), 4 (underline), 9
(strikethrough) and 2 (faint) work in nearly every modern emulator; the exceptions I know of are
the Linux text console and older Windows consoles, which lack italic. Some terminals show bold as a
brighter color instead of a bolder font (only for the 16 palette colors). So the plan is both: the
head emits the attributes and the default style sheet also changes the color, as the user
suggested, so the difference survives where an attribute does not. Normal text is not full
brightness; bold text and headings are. (Lynx does the same: its `COLOR:` settings map bold,
emphasis and underline to color pairs for terminals without those attributes.)

**F3. There is no font size.** Every character is one cell; `fontSize` matters only as the base
of `em` units. Headings get their size from decorations (S5.5), as the user proposed.

**F4. OpenTUI is out, and Ink is alive.** OpenTUI (`@opentui/core` 0.9.19) now requires Node
26.4 or Bun. Ink 8.0.0 supports React 19.3, Node 22+, the kitty keyboard protocol, alternate
screen, line-based incremental output and `overflow` with content offsets, but it has no mouse
input and draws borders only with its own box characters (see D1).

**F5. Keys.** Without help, terminals send the same bytes for Tab and Ctrl+I, Enter and Ctrl+M,
Escape and the start of Alt+key, and never send key releases. The kitty keyboard protocol fixes
all of that, including key releases and repeats (so `onKeyUp` and `repeat` become deliverable). It
is supported by kitty, Ghostty, WezTerm, foot, Alacritty, iTerm2 and VS Code; Windows Terminal
and Terminal.app do not appear in the support lists. The head turns it on when the terminal says
it supports it, and parses legacy sequences otherwise.

**F6. Clipboard and paste work over SSH.** OSC 52 sets the clipboard of the user's terminal from
the server (most terminals allow writing; reading is usually disabled), and bracketed paste (mode
2004) marks pasted text so that it is not taken for typed keys. While the app reports the mouse,
terminals select text natively only with Shift held (Option on macOS), so text boxes implement
their own selection and copy through OSC 52.

## S3. Architecture

The React Native head stands on React Native, which gives it layout, text input, scrolling, focus
and touch events. A terminal gives none of that, so `@holders/tui` has two halves: a **host layer**
(what React Native is to the native head: a React renderer with a few host components, layout,
painting, input and focus) and the **widgets** (what `@holders/native`'s own files are), which call
the core's hooks exactly as the other heads do.

### S3.1 Folders, from low level to high (see the folder-levels convention)

- `ansi/`: escape sequences out (SGR colors and attributes, cursor moves, modes) and in (the input
  parser for keys, mouse, paste and replies to queries); capability queries; color conversion from
  24-bit to 256 and 16 colors.
- `cells/`: `CellBuffer` (a grid of cells: grapheme, width, foreground, background, attributes);
  string width and grapheme splitting (`Intl.Segmenter` plus East Asian width); glyph tables
  (box-drawing lines and their junctions, eighth blocks, half blocks); the frame differ that turns
  two buffers into the escape sequences between them.
- `host/`: the React reconciler (`react-reconciler` 0.34) and its host nodes, each with a Yoga
  node; the px-to-cell quantizer (S4); layout; the painter (host tree to `CellBuffer`, with layers,
  clipping and scroll offsets); focus; the event dispatcher (hit testing, capture and bubble, the
  emulation in S6); `TuiRoot` (one terminal session). Host components: `Box` (a View), `Text`,
  `TextInput`, `ScrollBox` and `Layer` (an overlay, for Popup, Menu and Modal).
- `widgets/`: the head's style sheet (`defaults.ts`), `head.ts` (`tuiHead`), `extras.ts` (props
  starting with `tui`), and the widgets.

### S3.2 What it shares with the other heads

- **Styles** come from the core's `StyleEngine`, as in the native head. Most of
  `@holders/native/src/styling.tsx` does not depend on React Native (`StyledPart`, `useWidgetStyle`,
  `usePart`, `givePositionStates`, the cache of styled children, `installTheme`). **P6:** move that
  half into the core (for example `@holders/core/react`'s `useEngineStyle` family), with the engine
  taken from a context so that each terminal root has its own, and leave the conversion to React
  Native styles in the native head. Both heads then use one copy.
- **Event emulation.** The native head's `events.tsx` emulates clicks, long presses (context menu
  requests) and hover along a press's path. The terminal needs the same state machine fed by mouse
  reports instead of touches. **P7:** move the state machine into the core and keep the React Native
  plumbing in the native head, if the two turn out to need the same thing (I expect so).
- **Units.** Public numbers stay in layout pixels, as in every head: one cell is 10px wide and 20px
  tall (the user's proposal). Event coordinates are the pixel at the center of the cell under the
  mouse, `getBoundingClientRect()` returns pixels, `scrollX`/`scrollY` are pixels (snapped to whole
  cells), and the core's pixel constants keep their meaning (`tapSlop`, 10px, is one column;
  `scrollByLines`, 40px, is two rows).
- **Tests** run in vitest without jsdom: a test renders into an in-memory terminal and reads the
  screen as text. `@xterm/headless` checks that the escape sequences the differ writes produce the
  same screen as the `CellBuffer`. The DOM-based conformance kit (`test-kit/headConformance.tsx`)
  cannot run against this head, as it cannot against the native head; the terminal head gets its
  own tests of the same behaviors.

## S4. Layout: pixels in the style sheets, cells on the screen

Style sheets and `style` props are written in pixels (and `em`, `%`, `vw`...), the same for every
head. A terminal can only place things at whole cells. The question is when to round.

The user's starting idea (P4) is to lay everything out in pixels first, with characters 10px wide
and lines 20px tall, then reform the result to fit whole rows. The proposal here (P5) keeps the
user's "between lines" rule but applies it *before* layout, to the styles: the quantizer turns the
pixel lengths of margins, borders, paddings and gaps into whole rows and columns, and then Yoga
(React Native's flexbox engine, which the native head already relies on) lays everything out once,
in cells. See D2 for why.

Prior art, briefly. Text browsers have little to offer for pixel layout: Lynx ignores nearly all
CSS, and turns vertical spacing into whole blank lines, collapsing several into one (as CSS
collapses margins). Its useful ideas are elsewhere: form fields drawn as runs of `_` and
brackets (`[X]`, `(*)`), colors standing in for attributes (F2), and numbered links for keyboard
users (P8). The closest prior art is Textual, a Python TUI framework styled with CSS in cell
units: its `tall` and `wide` border types draw thin lines with eighth blocks, which the `tight`
border below borrows.

### S4.1 Runs

Going down a column of widgets, between one row of text (or other content) and the next, lies a
**run** of edges: the bottom padding, border and margin of the box above, the container's gap, and
the top margin, border and padding of the box below, plus the edges of any containers that the run
enters or leaves on the way. A box with no content, such as a 1px `m.Separator`, counts as an edge
too. For example, between the text of two TextBoxes styled like the HTML head's (frame border 1px,
input padding 8px, FlexCol gap 16px):

```
8 (padding) + 1 (border) + 16 (gap) + 1 (border) + 8 (padding) = 34px  →  round(34 / 20) = 2 rows
```

The rules, which apply the same way across a row of widgets with 10px columns:

- **Q1.** Add up the pixels of the whole run and round to whole rows, rounding halves up (so under
  10px gives no row, as the user said, and 10px to 29px gives one).
- **Q2.** Give the rows to the edges that most need to be seen: borders first, then padding that
  shows a background different from what is behind it, then the rest (margins, gaps, plain
  padding). Two line borders may share one row, which the painter joins (S4.3); two "tight"
  borders (S4.2) cannot, since one is drawn at the top of its cell and the other at the bottom.
- **Q3.** Where a run splits, because it enters a row of widgets side by side, round what comes
  before the split first and carry the leftover pixels (between -10 and +10) into each branch, so
  that the container's own edges get the same rows for every child.
- **Q4.** Widths, heights and flex bases given in pixels round to the nearest cell (`height: 100`
  is 5 rows); percentages, `flex` and `auto` are left to Yoga, which then works in whole cells.
- **Q5.** A text line is always one row, whatever its `fontSize` or `lineHeight`.

Yoga then sees integers only: `marginTop: 1` (rows), `paddingLeft: 1` (columns) and so on.

### S4.2 How rows and columns given to edges are drawn

Background before the details: a cell has one character, one foreground color and one background
color. Block characters split a cell between the two colors: `▀`/`▄` at half height, `▔`/`▁` at an
eighth, `▌`/`▐` at half width, `▏`/`▕` at an eighth. With them a row can show something thinner
than a row.

| Edge given a row or column | Drawn as |
|---|---|
| Border, `solid` (thin, under 3px) | `─` `│` with corners `┌┐└┘` (`╭╮╰╯` if `borderRadius` > 0) |
| Border, `solid` 3px or more | `━` `┃` (heavy) |
| Border, `double` (to add to the core's border styles) | `═` `║` |
| Border, `dashed` / `dotted` | `╌` `╎` / `┈` `┊` |
| Border with `tuiBorder: 'tight'` | `▁` above, `▔` below, `▕` left, `▏` right: a thin line hugging the content |
| Padding with a background, under 15px (rows) or 7.5px (columns) | `▄` above, `▀` below, `▐` left, `▌` right, in the box's background color: half a row of background |
| Padding with a background, 15px or more | a whole row or column of background |
| Margin, gap, padding without a background | blank |

**Edges that get no row** are drawn inside the content's row where that is possible: a bottom
border becomes an underline of the last row (in the border's color, with SGR 58 where supported),
a top border an overline (SGR 53, where supported), and padding with a background is already shown
by the content row's background. Left and right edges get columns more often, since a column is
only 10px.

### S4.3 Joining borders

When two boxes' borders land on the same cells (Q2 lets two borders share a row), the painter
joins them as `border-collapse` would in a table: each box-drawing character is four arms (up,
down, left, right) with a weight (light, heavy, double), and drawing one over another merges the
arms. `└` over `┌` makes `├`; a narrower box's `┐` over a wider box's `─` makes `┬`. A column of
bordered text boxes with one row between them becomes one grid:

```
         ┌────────────────────┐
Name     │Tank 7              │
         ├────────────────────┤
Volume   │1,500              L│
         └────────────────────┘
```

### S4.4 Examples

The same `<c.FlexCol>` of two TextBoxes under three style sheets:

```
Terminal head's defaults (compact; the field has a background, shown here as ░):

Name     ░Tank 7             ░
Volume   ░1,500             L░

HTML head's values, quantized (borders 1px, padding 8px, gap 16px; 34px → 2 rows):

         ┌────────────────────┐
Name     │Tank 7              │
         └────────────────────┘
         ┌────────────────────┐
Volume   │1,500              L│
         └────────────────────┘

`tuiBorder: 'tight'`, no padding, gap 30px (1 + 30 + 1 = 32px → 2 rows, one per border):

         ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁
Name     ▕Tank 7            ▏
         ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
         ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁
Volume   ▕1,500            L▏
         ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
```

(The rendered mockups, with colors, are in `tui-mockups.html`.)

### S4.5 Headings

The core's `headingSheet` sizes headings by `fontSize`, which a terminal cannot show (F3). The
terminal head's style sheet gives them borders instead, which the quantizer and painter already
handle, so that a theme can restyle them like any border:

```ts
'Heading.h1': { borderTop: '3px double', borderBottom: '3px double', margin: '20px 0', color: bright },
'Heading.h2': { borderBottom: '3px solid', margin: '20px 0 10px', color: bright }, // ━━━ heavy
'Heading.h3': { borderBottom: '1px solid', margin: '20px 0 10px', color: bright }, // ─── light
'Heading.h4': { color: bright }, 'Heading.h5': { color: accent }, 'Heading.h6': { color: muted },
```

So an h1 is three rows (`═══` above and below the text), h2 and h3 two rows each, as proposed. A
border spans its box, so a heading's line is as wide as its container unless the heading has
`alignSelf: 'flex-start'`.

### S4.6 Text, scrolling and overlays

- **Text** wraps at word boundaries by display width (a CJK character or most emoji take two
  cells). Characters of ambiguous East Asian width (box drawing, `●`, `ⓘ`) count as one cell, as
  nearly every TUI assumes; a terminal set to draw them two cells wide (an option in some CJK
  setups) will misalign. Nested `m.Span`s flatten into styled runs of one paragraph, as in a `display: block`
  container of the other heads. `whiteSpace: 'nowrap'` and `textOverflow: 'ellipsis'` work.
- **Scrolling:** `ScrollBox` clips its content and offsets it by whole rows and columns. The wheel
  scrolls 3 rows a notch. Scroll bars are one column (or row) of `│` with a `█`/`▐` thumb whose
  ends use eighth blocks, so a thumb can be positioned in eighths of a cell.
- **Overlays:** Popup, Menu, Modal and the like render into a `Layer`, painted after the page in
  the order opened. A Modal's backdrop darkens the cells below it by blending their colors toward
  the background, since the painter knows every cell's colors (cells in the terminal's default
  colors get the faint attribute instead).

## S5. Colors and attributes

The default style sheet is written in CSS colors through the same custom properties as the other
heads (`--h-text`, `--h-muted`, `--h-field`, `--h-accent`...), so app themes carry over. It has a
dark and a light palette and picks one from the terminal's background color (asked with OSC 11);
terminals that do not answer get the dark one. The page's own background is left transparent, so
the terminal's background shows, and `transparent` everywhere means the terminal's default color.
Colors are sent as 24-bit when the terminal supports it, otherwise as the nearest of the 256 or 16
colors.

- Normal text: `--h-text`, about 80% brightness; bold text and headings: `--h-bright` (white, or
  black on a light background) plus SGR 1. Italic: SGR 3 plus a slight tint. `<m.Span
  class="code">` gets a background.
- Focus must be visible without a mouse: a focused editor's field gets `--h-field-focus`, a focused
  button is drawn in `--h-accent`, and the terminal's own cursor sits in the focused text box (so
  input methods and screen magnifiers follow it).

## S6. Input

### S6.1 Keyboard and focus

Tab and Shift+Tab move the focus through focusable host nodes in tree order (`tabIndex` as in the
DOM); a Modal traps the focus. Key events go to the focused node's path, capture then bubble, with
the DOM's `key` and `code` names. Ctrl+C exits unless a handler calls `preventDefault()` (a text
box with a selection copies instead). The bindings below are defaults that `renderTui`'s `keys`
option can change.

### S6.2 Mouse, hover and the context menu (the user's "limited mouse support" point)

The head turns on modes 1003 and 1006 (S2, F1), and builds pointer events from the reports:
`onPointerDown/Move/Up`, `onClick`, `onContextMenu` (right button), `onWheel`, and hover
(`onPointerOver/Out/Enter/Leave`) with `pointerType` 'mouse'. On top of that it emulates, as the
React Native head does:

- **Long press** (500 ms without moving a column): `onContextMenu` with `button` 2; if no handler
  calls `preventDefault()`, the element hovers until the button is released.
- **A click that nothing handles** hovers the element until the next click, but only until the
  terminal has sent its first bare movement: once real hover has been seen, this emulation stops.
- **Keyboard:** Shift+F10 and the Menu key send `onContextMenu` to the focused element (at its top
  left corner); F1 hovers the focused element until the focus moves or F1 is pressed again (F1 is
  the traditional "help on this" key, and hover mostly shows help; GNOME Terminal keeps F1 for
  itself, so Alt+H does the same).
- **The tell:** events that no pointing device made (keyboard context menus and keyboard or
  emulated hover) have `pointerType` '' and `pointerId` -1, as the DOM's Pointer Events
  specification gives a context menu opened from the keyboard. Code can tell a real hover by
  `pointerType === 'mouse'`.
- **Later (P8): hint mode**, as in Lynx's numbered links or Vimium: a key labels every element
  that takes clicks or hover (including ones the keyboard cannot focus, such as SVG shapes and
  clickable rows); typing a label clicks it, and a modifier right-clicks or hovers it.

A key (F12 by default) turns mouse reporting off and on, so the user can select text with
the terminal itself.

### S6.3 Text editing

`TextInput` (host layer) keeps the text, the caret and a selection, and handles the usual editing
keys (arrows, Home, End, Ctrl+arrows by word, Backspace, Delete, Shift to select, Ctrl+A), mouse
clicks and drags, bracketed paste and OSC 52 copy. The editors call the core's `useTextEditing`
with it, as the other heads do with `<input>` and `TextInput`.

## S7. Widgets

Each widget follows the core's contract and the HTML head's keyboard behavior (the terminal is
keyboard-first, so the HTML head, not the touch-oriented native head, is the model for behavior).
First guesses at looks, to settle while building:

| Widget | Look |
|---|---|
| TextBox, NumberBox, Select, ComboBox | a field background, one column of padding at each end; `▾` for drop-downs; a NumberBox's stepper is `▴▾` in a 2-column button |
| CheckBox, Switch, RadioGroup | `[x]`, `[ ]`; a 3-column track with the knob at one end (`  ●` on the accent color when on); `(•)`, `( )` |
| SegmentedControl, ToggleButtons | options side by side, the chosen one in `--h-accent` |
| Button | ` Label ` on the button color, or `[ Label ]` in the 16-color mode; pressed is inverted |
| Slider | `━━━━━●──────` |
| GroupBox, Expander | a box with the title in its top border (`┌─ Title ───┐`); `▸`/`▾` |
| Tabs | `Name │ Other │ Third` with the chosen tab bright and underlined by the strip's line |
| Menu, Popup, Select's drop-down | a `Layer` with a border, under or beside its anchor (the core's `placePopup`) |
| Modal | a centered `Layer` with a title in its border over a darkened page |
| InfoTip | `ⓘ` (or `i` in the 16-color mode), bubble in a `Layer` on hover or focus |
| SplitPane | a `│` or `─` separator that drags by whole cells |
| m.Svg | later (M4): shapes drawn with half blocks (two pixels per cell, each in its own color) or braille dots (2×4 per cell, one color) |

## S8. Demo

`npm run demo:tui` runs the demo in the current terminal; `npm run demo:tui -- --ssh 2222` serves it
over SSH with the `ssh2` package (`ssh -p 2222 localhost`), which also sidesteps how Node reads
the Windows console while developing on this PC. The demo shows the HTML head's `DemoPage` (after
replacing its few HTML elements with `m.Span` and `c.Div`, so it becomes head-neutral) and a few
terminal-specific pages (headings, the run rules, overlays).

## S9. Milestones

- **M1. Host layer and the basics:** input parser, capabilities, `CellBuffer` and differ,
  reconciler, quantizer, Yoga layout, painter, focus, mouse events and the emulation of S6.2,
  `TextInput`; widgets: containers, `m.Span`, `m.Heading`, Button, Field, TextBox, TextArea,
  NumberBox (with stepper), CheckBox, Switch, RadioGroup, SegmentedControl; the demo in the current
  terminal. P6 (shared styling) lands here.
- **M2. Overlays:** `Layer`, Popup, InfoTip, Menu, MenuButton, ContextMenu, Modal, MessageBox,
  Tabs, Select, ListBox (virtualized through the core's `useRowPlan`), ComboBox, ToggleButtons,
  CheckBoxGroup.
- **M3. Layout widgets:** Scroller and scroll bars, SplitPane, Draggable, Slider, GroupBox,
  Expander, Separator, Stepper.
- **M4. Extras:** the SSH demo server, hint mode (P8), `m.Svg`.
- **M5 (if wanted). Inline mode:** rendering in the normal screen below the shell prompt (as Ink
  does, for CLI wizards) instead of the alternate screen; popups then stay inside the app's rows.

## S10. Decisions

**D1 (open). What the host layer is built on.**

- **P1. Our own renderer** on `react-reconciler` and `yoga-layout`, with the terminal handling
  above. *Pros:* full control of what the head needs and Ink lacks: mouse and hover, hit testing,
  overlays in layers, edges drawn with partial blocks and joined borders (S4.2–S4.3), cell-level
  diffs for SSH, many terminals per process. *Cons:* by my rough estimate 1,500 to 2,500 more lines
  than P2 to write and maintain (reconciler host config, painter, differ, key parser, focus), since
  P2 also needs the mouse, hit testing and edge drawing written by us.
- **P2. Ink 8.** *Pros:* a mature renderer (reconciler, Yoga, kitty keys, focus, cursor,
  incremental output). *Cons:* no mouse at all; it draws borders only with its own characters, one
  cell thick, so S4.2 would mean drawing every edge ourselves as text; its focus is registration
  order, not tree order; output is line-based; it owns stdin, so mouse reports would have to be
  intercepted before its key parser sees them.
- **P3. A React Native shim**, as react-native-web is for browsers: implement `View`, `Text`,
  `TextInput`, `ScrollView`, `Modal` and `Pressable` for the terminal and reuse the native head's
  widgets. *Pros:* the least widget code. *Cons:* the native widgets are built for touch (44px
  targets, no arrow keys between options, a ComboBox list without a popup, submenus without
  hover), which is the opposite of what a keyboard-first terminal needs; React Native's API
  surface is large.

Recommendation: P1.

**D2 (open). When pixels become cells.**

- **P4. Lay out in pixels, then reform** (the user's idea). *Pros:* the layout engine sees the
  styles exactly as written; adjacency is known from the result. *Cons:* sizes that come from the
  screen (a Scroller that fills the terminal, `flex: 1`, `justifyContent: 'space-between'`) are
  decided in pixels, so after rounding the rows no longer add up to the terminal's height. Example:
  a column 24 rows (480px) tall holds a 26px-spaced form of 10 fields and a `flex: 1` list; in
  pixels the list gets 480 − 10×46 = 20px, one row; after the form's 26px gaps round to 20px, the
  form is 60px shorter, and the list must grow to 4 rows. Fixing that is a second flex layout in
  cells, which is P5 plus an extra pass.
- **P5. Quantize the edges, then lay out in cells** (S4.1, the user's between-line rule applied
  to runs of edges). *Pros:* one layout pass, in the units of the screen; whatever Yoga decides
  (filling, growing, centering, wrapping) lands on whole cells. *Cons:* the quantizer decides from
  the tree's structure and flex direction which edges are adjacent, which is only approximate where
  layout decides it (wrapped flex rows, absolute positioning); there, each box's edges round on
  their own.

Recommendation: P5.

**D3 (open). How users without a mouse hover and right-click.** S6.2 proposes F1 (or Alt+H) to
hover the focused element, Shift+F10 or the Menu key for its context menu, and hint mode later.
The alternatives are making the focused element hover automatically (simple, but every tooltip
would pop up while tabbing through a form), or a keyboard-driven pointer (arrow keys move a
pointer; slow to use). Recommendation: the proposal.

Decided without asking (revisit if wrong): the package name `@holders/tui`; an async `renderTui`
(S1); one cell = 10×20 layout pixels in public APIs (S3.2); colors from CSS and `--h-*` variables
with dark and light palettes (S5); the HTML head's keyboard behavior (S7); `double` added to the
core's border styles; full-screen (alternate screen) first, inline mode last (M5).
