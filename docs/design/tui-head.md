# The terminal head (`@loyc/hydral-tui`): design

Status (2026-12-21): milestones M1, M2, M3 and M5 are built, and pointer mode (S6.4); the rest of M4
(the SSH demo server) is not. The user chose P1, P5 and the D3 proposal (S10); the rest was decided without
asking and can be revisited.

`@loyc/hydral-tui` renders the widgets in a text terminal, from Node.js 24, including over SSH. It is a
fifth head beside `@loyc/hydral-html`, `@loyc/hydral-html-mui`, `@loyc/hydral-html-3d` and `@loyc/hydral-native`:
head-neutral code (`<e.TextBox label="Name" value={t.name}/>`) shows up in a terminal unchanged.

```tsx
import { initUi } from '@loyc/hydral/react';
import { renderTui, tuiHead } from '@loyc/hydral-tui';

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
  (the way Charm's Wish serves Go TUIs). Therefore nothing about a terminal is global: each
  `TuiSession` has its own size, capabilities, screen buffer, focus, hover, overlays and input
  parser, and nothing listens to `process.stdout`'s resize unless it is the session's output. What
  sessions share is what every head shares (the widget registries, `installTheme`'s sheets) and the
  style engines, which are cached by (columns, rows, dark or light), so terminals of the same size
  reuse one.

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
their own selection and copy through OSC 52, and so does the head for the rest of the screen (S6.5).
Not every terminal takes OSC 52: VTE (GNOME Terminal and the other terminals built on it) refuses it
on purpose (VTE issue 2495, open), and PuTTY lacks it; Windows Terminal, kitty, Ghostty, WezTerm,
foot, iTerm2 and Terminal.app take it.

**F7. Key releases.** The kitty keyboard protocol reports releases (`onKeyUp`), which pointer mode
uses for dragging while a key is held (S6.4). Windows Terminal added the protocol in 1.25 (preview,
March 2026), but Microsoft's notes mention only telling keys apart, not releases (flag 2); its own
win32-input-mode (mode 9001) reports releases, but probably does not reach an app behind
`ssh.exe`, which reads console input and writes its own bytes; and one report says ConPTY does not
reliably pass the terminal's replies back to an app. To be checked on this PC, locally and over
SSH. Alt+arrows drag in every terminal, so pointer mode does not depend on releases.

## S3. Architecture

The React Native head stands on React Native, which gives it layout, text input, scrolling, focus
and touch events. A terminal gives none of that, so `@loyc/hydral-tui` has two halves: a **host layer**
(what React Native is to the native head: a React renderer with a few host components, layout,
painting, input and focus) and the **widgets** (what `@loyc/hydral-native`'s own files are), which call
the core's hooks exactly as the other heads do.

### S3.1 Folders, from low level to high (see the folder-levels convention)

- `ansi/`: escape sequences out (SGR colors and attributes, cursor moves, modes) and in (the input
  parser for keys, mouse, paste and replies to queries); capability queries; color conversion from
  24-bit to 256 and 16 colors.
- `cells/`: `CellBuffer` (a grid of cells: grapheme, width, foreground, background, attributes);
  string width and grapheme splitting (`Intl.Segmenter` plus East Asian width); the stages of S4.7
  after the first (`displayList.ts`, `combine.ts`, and `plainBackend.ts` with `characters.ts`, the
  masks; `simpleKitty.ts`, the backend with images; `rasterizer.ts` and `resvg.ts`, which draw SVG); the frame differ that turns two buffers into the escape sequences between them.
- `host/`: the React reconciler (`react-reconciler` 0.34) and its host nodes, each with a Yoga
  node; the px-to-cell quantizer (S4); layout; the collector (`collect.ts`: host tree to
  `DisplayList`, with clipping and scroll offsets); the event dispatcher (capture and bubble); `TuiSession` (one
  terminal: focus, hit testing, the emulation in S6, overlays, painting); `renderForTest`. Host
  components: `Box` (a View; `layer="popup"` or `"modal"` makes it an overlay, painted after the
  page; `scrollTop`/`scrollLeft` offset its content), `Text` and `TextInput`.
- `widgets/`: the head's style sheet (`defaults.ts`), `head.ts` (`tuiHead`), `extras.ts` (props
  starting with `tui`), and the widgets.

### S3.2 What it shares with the other heads

- **Styles** come from the core's `StyleEngine`, as in the native head. **P6 (done):** the half of
  the native head's `styling.tsx` that does not depend on React Native moved into the core as
  `makeEngineStyler` (`@loyc/hydral/impl`), which makes `useWidgetStyle`, `usePart`,
  `usePartIfNamed` and `givePositionStates` for a head from its `useEngine()` and its part class.
  The terminal head's `useEngine()` takes the engine for the session's size and darkness from
  `useTuiSession()`.
- **Event emulation.** The native head's `events.tsx` emulates clicks, long presses and hover from
  touches. The terminal's emulation (S6.2) turned out to differ enough (it gets real hover from
  some terminals, hover keys, and mouse reports rather than touches) that it lives in `TuiSession`;
  P7, sharing one state machine, was dropped.
- **Units.** Public numbers stay in layout pixels, as in every head: one cell is 10px wide and 20px
  tall (the user's proposal). Event coordinates are the pixel at the center of the cell under the
  mouse, `getBoundingClientRect()` returns pixels, `scrollX`/`scrollY` are pixels (snapped to whole
  cells), and the core's pixel constants keep their meaning (`TapSlop`, 10px, is one column;
  `scrollByLines`, 40px, is two rows).
- **Tests** run in vitest without jsdom: a test renders into an in-memory terminal and reads the
  screen as text. `@xterm/headless` checks that the escape sequences the differ writes produce the
  same screen as the `CellBuffer`. `describeSharedBehavior` (in `test-kit/sharedBehavior.tsx`)
  runs the same scenarios against this head as against the others, through a `Driver` that sends
  keys and mouse input and reads the screen.

## S4. Layout: pixels in the style sheets, cells on the screen

Style sheets and `style` props are written in pixels (and `em`, `%`, `vw`...), the same for every
head. A terminal can only place things at whole cells. The question is when to round.

The user's starting idea (P4) was to lay everything out in pixels first, with characters 10px wide
and lines 20px tall, then reform the result to fit whole rows. The head does P5 instead (D2): it
keeps the user's "between lines" rule but applies it *before* layout, to the styles: the quantizer
(`host/quantize.ts`) turns the pixel lengths of margins, borders, paddings and gaps into whole rows
and columns, and then Yoga (React Native's flexbox engine) lays everything out once, in cells.

Prior art, briefly. Text browsers have little to offer for pixel layout: Lynx ignores nearly all
CSS, and turns vertical spacing into whole blank lines, collapsing several into one (as CSS
collapses margins). Its useful ideas are elsewhere: form fields drawn as runs of `_` and
brackets (`[X]`, `(*)`), colors standing in for attributes (F2), and numbered links for keyboard
users (P8). The closest prior art is Textual, a Python TUI framework styled with CSS in cell
units: its `tall` and `wide` border types draw thin lines with eighth blocks, which gave this head's
`tight` line style (S4.2).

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
  10px gives no row, as the user said, and 10px to 29px gives one). A visible border always gets a
  row, since a border without one cannot be drawn as a line; if the run has too few rows for its
  borders, two borders with only margins (or gaps) between them share a row: the margin between
  gets -1 rows, so that the two boxes overlap by one row, where their borders join (S4.3).
- **Q2.** Give the rows to the edges that most need to be seen: borders first, then boxes without
  content that show a background (a 1px `m.Separator`), then padding that shows a background,
  then the rest (margins, gaps, plain padding) in proportion to their pixels.
- **Q3.** Where a run splits, because it enters a row of widgets side by side, round what comes
  before the split first and carry the leftover pixels (between -10 and +10) into each branch, so
  that the container's own edges get the same rows for every child. A container with one child
  does not split a run, whichever way it lays out its children.
- **Q4.** Negative margins round on their own, so that a box can move up over a label by a whole
  row (as border-mode labels do).
- **Q5.** In a `display: block` container (`c.Div`), the margins between two children collapse
  first, as in CSS (the larger wins); in flex containers they add up, as in CSS.
- **Q6.** Widths, heights and flex bases given in pixels round to the nearest cell (`height: 100`
  is 5 rows); percentages, `flex` and `auto` are left to Yoga, which then works in whole cells.
- **Q7.** A text line is always one row, whatever its `fontSize` or `lineHeight`.
- **Q8.** An outline gets no cells and does not count in a run, so it never changes a size or a
  position.
- **Q9.** Two facing paddings that would be drawn as half blocks (S4.2), with only margins or a gap
  between them, share one cell when the run has too few for both: the margin between gets -1 cells,
  as between two borders (Q1), and each half block takes its half of the cell, leaving nothing to
  the margin.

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
| Border, `double` | `═` `║` |
| Border, `dashed` / `dotted` | `╌` `╎` / braille: `⠤` `⢸` |
| Border, `tight` (not CSS; CSS gets `solid`) | eighth blocks on the edge of each cell that faces the content, so that the line hugs it: `▁` above, `▔` below, `▕` left, `▏` right; the corners stay blank |
| A box without content, 1 cell thick, with a border or background (a separator) | `─` or `│` |
| Padding with a background, under 15px (rows) or 7.5px (columns), with no border on that side | `▄` above, `▀` below, `▐` left, `▌` right, in the box's background color: half a row of background |
| Padding with a background, 15px or more | a whole row or column of background |
| Margin, gap, padding without a background | blank |

**Two colors per cell.** A cell has one foreground and one background, so a box's margin, border
and padding cannot each show their own color in one cell. The head copes in three ways: a border
always has its own row or column, drawn as a line in the border's color over the box's background
(which starts at the line, but S4.7 gives the whole cell its color); padding under 0.75 cell becomes
a half block, whose two halves show the padding's color and what is behind; margins are transparent,
as in CSS.

**Where a line lies in its cell** (`getLineInset` in `src/host/collect.ts`). A `tight` line lies on
the edge that faces the content. Others lie near the middle of the cell, at the same place in every
cell, so that those of neighbors meet: a line under 3px, or a double one, in the middle of the third
pixel column or the fourth pixel row of S4.7, and a thicker one in the exact middle. A thin line in
the exact middle would straddle two pixels, and so look twice as thick and half as strong.

**Widths under 2px look fainter.** A pixel of S4.7 is 2.5px wide, so a 1px line covers 40% of it, and
gets 50% of its color after `LightLineBoost`. A 2px line gets all of it. So the head's own sheet
draws its lines 2px wide, its heavy ones 5px and its `tight` ones 2.5px.

**Outlines** (`outline`, `outlineStyle`, `outlineColor`, `outlineWidth`, `outlineOffset`; the
core's style engine knows them, so that sheets can use them in every head) take no room, as in CSS
(Q8), and are drawn as borders are: in the ring of cells just outside the box, or `outlineOffset`
further out (rounded to whole cells; negative moves it in), after everything else in the tree or
layer. `auto` draws as `solid`.

A side of an outline is drawn only if all of its cells have room, rather than in pieces, and a corner
only if both of its sides are. A cell has room if

- it shows the background that the box sits on, with at most lines and partial fills on it: not text
  (including its spaces), nor another background;
- it is not on a border of the box's ancestors (such as a Modal's around its buttons), nor clipped;
- it has no border at all, if the outline is `tight` and translucent, as an unfocused Button's frame
  is. A line and an eighth block cannot join, and the border matters more.

Where the outlines of neighbors want the same cells, such as the column between two buttons, both are
drawn, and S4.7 shows the character nearest to the two: the outline that stands out more, normally
that of the focused button, or else the right one. The row between two buttons works the same way,
and where a side meets a top or bottom, the longer line shows. Symbols for Legacy Computing (Unicode
13) has characters with both (U+1FB80 has the top and bottom eighths, and U+1FB7C to U+1FB7F have the
corners), but the user saw empty rectangles for them in Git Bash and in the browser demo, whose fonts
lack them, so the head does not use them. Two buttons one column apart, with nothing focused and then with Save focused
(from `widgets/basics.test.tsx`):

```
 ▁▁▁▁▁▁ ▁▁▁▁▁▁        ▁▁▁▁▁▁ ▁▁▁▁▁▁
▕ Save ▕ Undo ▏      ▕ Save ▏ Undo ▏
 ▔▔▔▔▔▔ ▔▔▔▔▔▔        ▔▔▔▔▔▔ ▔▔▔▔▔▔
```

Two half blocks facing each other in a cell (Q9) fill it with their two colors, or with one if the
boxes have the same color, so that they look joined. The head's buttons do not meet this, since
their 10px side padding is a whole column (and they have no vertical padding), but a sheet that
gives same-colored boxes side padding under 7.5px should keep them at least 5px apart: then the run
rounds to two cells, and the half blocks get one each.

### S4.3 Joining borders

When two boxes' borders land on the same cells (Q2 lets two borders share a row), they join as
`border-collapse` would join them in a table, since the character nearest to both (S4.7) is the one
with all of their lines: `└` over `┌` makes `├`; a narrower box's `┐` over a wider box's `─` makes
`┬`. A column of bordered text boxes with one row between them becomes one grid:

```
         ┌────────────────────┐
Name     │Tank 7              │
         ├────────────────────┤
Volume   │1,500              L│
         └────────────────────┘
```

A popup or dialog can also land on lines of the page. Its background hides the part of a line that
leads into it, so a line that passes under a popup gives `┴` in its top border, not `┼`:

```
┌───────┐
│ ┌─┴─┐ │
│ │x  │ │
│ └─┬─┘ │
└───────┘
```

Lines join only if they stand out about as much from the background. The part of a line in a cell is
small, so if it is less than about half as strong as the other line, the character without it is
nearer. That is right for a popup's border over a fainter line of the page, and for lines that a
dialog's backdrop darkened. But where a focused field's bright frame meets the gray frame of the next
field, their shared corner can be `│` rather than `├`, which leaves a gap of half a cell in the gray
line.

### S4.4 Examples

A form under the head's own style sheet, in the three label placements (from the tests in
`widgets/basics.test.tsx`; fields have a background, which text cannot show here). As in the HTML
head, every control in a form is as wide as the widest (the radio buttons here):

```
Labels on the left (LabelPlacementContext 'left'): one row per field; FlexCol's 8px gap is no row

Name            Tank 7
Volume          1,500           L ▴▾
Shape          ( ) cylinder  (•) box
Heated         [x]

Labels on top: the label, the control, and a blank row (marginBottom 12px + gap 8px = 1 row)

Name
 Tank 7

Volume
 1,500              L ▴▾

Labels in the border: each field's frame has a 1px border, and its label sits on the top border
(position absolute, top -20px); the frames' borders share rows (Q1) and join (S4.3)

┌─Name─────────────────┐
│Tank 7                │
├─Volume───────────────┤
│1,500             L ▴▾│
├─Shape────────────────┤
│( ) cylinder  (•) box │
├─Heated───────────────┤
│[x]                   │
└──────────────────────┘
```

The HTML head's values, quantized, would give each field a frame of its own (borders 1px, input
padding 8px, gap 16px: 34px, so 2 rows between the text of two fields, one per border):

```
         ┌────────────────────┐
Name     │Tank 7              │
         └────────────────────┘
         ┌────────────────────┐
Volume   │1,500              L│
         └────────────────────┘
```

(The mockups drawn before the head was built, with colors, are in `tui-mockups.html`.)

### S4.5 Headings

The core's `headingSheet` sizes headings by `fontSize`, which a terminal cannot show (F3). The
terminal head's style sheet gives them borders instead, which the quantizer and painter already
handle, so that a theme can restyle them like any border:

```ts
Heading: { color: bright },
'Heading.h2, Heading.h3, Heading.h4, Heading.h5, Heading.h6': { margin: '28px 0 0' },
'Heading.h1': { margin: '28px 0', borderTop: `3px double ${accent}`, borderBottom: `3px double ${accent}` },
'Heading.h2': { borderBottom: `5px solid ${accent}` }, // ━━━ heavy
'Heading.h3': { borderBottom: `2px solid ${accent}` }, // ─── light (heavy starts at 3px)
'Heading.h5': { color: accent }, 'Heading.h6': { color: muted },
```

So an h1 is three rows (`═══` above and below the text), h2 and h3 two rows each, as proposed. The
28px margin is one blank row after text (1.4 rows) and also after a heading's line (2px + 28px is
1.5 rows: the line's row and a blank one). In a `c.Div` the margins between headings collapse
(Q5):

```
════════
One
════════

Two
━━━━━━━━

Three
────────

Four
```

A border spans its box, so a heading's line is as wide as its container unless the heading has
`alignSelf: 'flex-start'`.

### S4.6 Text, scrolling and overlays

- **Text** wraps at word boundaries by display width (a CJK character or most emoji take two
  cells). Characters of ambiguous East Asian width (box drawing, `●`, `ⓘ`) count as one cell, as
  nearly every TUI assumes; a terminal set to draw them two cells wide (an option in some CJK
  setups) will misalign. Nested `m.Span`s flatten into styled runs of one paragraph, as in a
  `display: block` container of the other heads. `whiteSpace: 'nowrap'` and
  `textOverflow: 'ellipsis'` work.
- **Boxes in text** (D9): a `Box` inside a `Text`, such as an `m.InfoTip` or `m.Button` in an
  `m.Span`, flows in the paragraph as `inline-block` does in CSS. It is laid out by itself (its own
  Yoga root), as wide as its content but no wider than the line, and wraps as a word does. A box
  taller than a row makes its line taller, and the line's text is beside the box's last row. In a
  `c.Div`, the widgets that flow in text in HTML (`m.Span`, `m.Link`, `m.Icon`, `m.Image`,
  `m.Button`, `m.InfoTip` and `m.Svg`) join the paragraph of the text around them. A box with
  `position: 'absolute'` takes no room in the paragraph: the box around the paragraph owns its
  Yoga node and positions it. Painting and hit testing still follow the paragraph, so its opacity,
  clipping and pointer events apply to the absolute box too.
- **Scrolling:** `c.Scroller`'s viewport is a `Box` with `overflow: 'hidden'` whose `scrollTop`
  and `scrollLeft` offset its content by whole rows and columns (so its `scrollX` and `scrollY`
  holders get multiples of 10px and 20px). The wheel scrolls 3 rows a notch (Shift scrolls
  sideways); keys that the focused widget does not use (arrows, PageUp, PageDown, Home, End) scroll
  the Scroller, as in a browser (with nothing focused, they scroll the outermost Scroller, S6.1);
  focus moving inside scrolls the focused node into view. Scrolling into view (that, and pointer
  mode's arrows, S6.4) keeps the Scroller's `scrollPadding` clear between the node and the
  viewport's edges, beyond the adornments' room; the style sheet's default is `'40px 20px'`, 2 rows
  above and below and 2 columns at the sides, rounded to whole cells as other lengths are (Q6), and
  a percentage is of the viewport's size. A node too big for the room inside the padding shows its
  start; the padding never scrolls past the content's ends; and on a small viewport each side's
  padding shrinks to at most half of what one row (or column) leaves, so that the node still shows.
  The viewport passes this room (padding plus adornments) to pointer mode as the host prop
  `scrollPadding`. A ListBox and a multi-line TextBox scroll themselves, not as Scrollers, keeping
  just their cursor's row or caret in view. A terminal
  has no scroll bars of its own, so `scrollBars="platform"` (the default) draws `m.VScrollBar` and
  `m.HScrollBar` beside the viewport while the content overflows. Scroll bars are one cell thick:
  `▲`/`▼` (`◀`/`▶`) arrows that repeat while held, a `│` (`─`) track that pages when pressed, and a
  `█` thumb, at least one cell long, whose ends use eighth blocks (`▁▔▏▕`) so that it moves in
  eighths of a cell.
- **Overlays:** Popup, Menu, Modal and the like render a `Box` with `layer="popup"` or
  `layer="modal"`, which is laid out on its own (at its `left` and `top`, from the core's
  `placePopup`) and painted after the page, by `zIndex` and then in mount order. Events bubble from
  a layer to its React parent, as through a portal. A modal layer's backdrop darkens the cells
  below it by blending their colors toward the background, since it is an entry of the display list
  over them (cells in the terminal's default colors get the faint attribute instead), and it keeps
  clicks and the Tab key inside. Escape closes the last overlay opened, a press outside a popup
  closes it, and closing an overlay gives the focus back to where it was.

### S4.7 Drawing by cell: display list, pixels and characters (D10)

A frame is drawn in three stages. No stage has rules about which box owns a cell: a cell shows the
character that looks most like what was drawn there.

1. **Collect** (`collectTree` in `src/host/collect.ts`). A pass over the laid-out tree adds *entries*
   to the cells they touch, in paint order (`DisplayList`). Coordinates are layout pixels (a cell is
   10 by 20) relative to the screen, so an entry that covers several cells is one object that each of
   them refers to. An opaque fill drops the entries it hides. The kinds of entries:
   - a filled rectangle;
   - a border, outline or separator: one entry with its rectangle, corner radii, and each side's
     width, color and style (four rectangles could not have rounded corners);
   - a character: its grapheme, position and a style object shared by its run. Spaces are entries
     too: without them, lines would show through between the words of a label (`├─Access─code─┤`);
   - a group with an opacity and entries of its own, for CSS `opacity`;
   - a modal's backdrop.
2. **Combine** (`CellCombiner` in `src/cells/combine.ts`, which any backend can use). It turns a
   cell's entries into pixels, as many as the backend asks for, with the character on top if there is
   one. It does not snap lines to pixels: a pixel that a line or a fill covers in part gets a part of
   its color. Dashes and dots depend on the pixel's position on the screen, so that neighboring cells
   agree: a dashed line is on for three pixels and off for one (but whole in the cell of a corner,
   where a gap could remove an arm), and a dotted one is on where x + y is even. A pixel that
   nothing covers stays marked as the terminal's default background.
3. **Draw** (`Backend` in `src/cells/displayList.ts`). A backend turns the list into output, and says
   how many pixels it wants per cell.

A terminal can show only one color behind a character. In a cell with a character or a line, that is
the color of the last fill that reached the cell, even if it covers only a part of it, as a popup's
background does in the cells of its border. So the combiner keeps lines apart from fills, and puts
them on that color at the end.

**The plain backend** (`plainBackend`) asks for 4 by 8 pixels per cell, and makes `CellBuffer` cells:

- A cell with a character shows it. If all pixels are equal, the cell is blank, in that color.
- Otherwise it picks the character whose *mask* looks most like the pixels
  (`src/cells/characters.ts`). A mask is one 32-bit number, with a 1 for each pixel that the
  character paints. The pixels' brightness comes from the standard perception formula, scaled so that
  the darkest is 0 and the brightest is 1. If the pixels differ but their brightness does not, it uses
  (R+G+B)/3 instead. Where the cell's background shows, 0 is the background, and the others are how
  much they differ from it, so that dark and light lines on it count alike.
- The error of a mask is the sum of |mask - brightness|, reduced by 0.25 (to no less than 0) at the
  *edges*, the pixels beside one where the mask has the other value. The error of a mask with its two
  colors swapped is computed from the same sums. Colors are swapped only if that is nearer (not
  equally near), and never where the background shows, since a line must not become the background.
- `findNearestMask` finds the smallest error without a loop over pixels: a few shifts of a mask give
  its edges, and tables give the sum of the errors for each of its four bytes. Most cells have two
  colors, so 32 bits hold their pattern, by which the choice is cached. Without the cache, the search
  took a fifth of the painting time.
- One table has all characters, each drawn once: blocks (halves, eighths, quadrants) and box-drawing
  lines. A line also gets versions a pixel to the right, a pixel down, and both, for the places where
  lines can lie. The 255 braille patterns, for dotted lines and curves, are generated, each in the
  same four places. Every mask is a candidate in every cell. The table leaves out U+25A0 to U+25B6,
  because fonts disagree on their sizes.
- The colors of the cell are the averages of the pixels on each side of the mask. A mask shows `│` a
  quarter of a cell wide, but fonts draw it about a sixth wide, so the color of a light line moves
  25% further away from the background (`LightLineBoost`).

So a line in the middle of a cell is `─` and one at its edge is `▁`; lines that meet join; a popup
hides what it covers, and its border joins a line that it crosses if they look alike. No rule says so.

One pattern has no good character: two lines of the same color with one empty pixel between them, the
left one on the cell's edge (a frame's right side beside a light border). The nearest mask is braille
(`⣿`). `║` would be right, but its mask has its lines a pixel further to the right.

**Pictures.** An `m.Svg` is one `PictureEntry` in each cell that it touches, all with the same `Picture`:
the whole drawing at the backend's pixels per cell. The combiner reads the cell's own block of it. Since a
drawing has antialiased edges, most of its cells have more than two colors, so `plainBackend` remembers
the character it picked for each cell of a picture while its pixels stay the same. See D11.

`findMask` compares brightness only, so where three areas meet in a cell (an outline between a tank's
water and the page), it split the one of medium brightness at random, e.g. as `╚`. So for pictures,
`pickPictureCharacter` takes the mask that divides the pixels into the two most even colors instead, if
that is clearly better.

**`simpleKitty`** (`SimpleKitty` in `src/cells/simpleKitty.ts`) shows pictures as images, in terminals that
answer a query of the kitty graphics protocol at startup (`TuiOptions.backend` forces a backend). It draws cells
without a picture as the plain backend does. A cell with a picture keeps its character, but gets the
default background, and its pixels, lines included, go to one image of the whole screen:

- The image is transparent in every cell that shows no picture, such as those under a popup, and in those
  that the selection inverts.
- Pictures are drawn at 5 by 10 pixels per cell (`TuiOptions.imagePixelsPerCell`), and the terminal scales
  them to its cells. kitty fits an image in its cells without stretching it, which would leave gaps between
  strips where cells are not exactly twice as tall as wide. So the head asks for the size of a cell
  (`CSI 16 t`), at startup and after a resize, and repeats pixels until a strip has the same aspect ratio
  (`getSentPixelsPerCell`).
- It is sent in strips of 4 rows (`StripRows`), as raw pixels compressed with zlib: only strips that have a
  picture and whose pixels changed. A strip of which only cells changed is placed again without its pixels,
  since a terminal may remove an image from a cell that is written. (WezTerm of 2026-12-23 keeps an image that has
  a placement id, as ours do.)
- Its z-index is -1. A "very deep" one, below -1,073,741,824, would hide the image under colored cells by
  itself, but WezTerm has no such layer: it draws every image with z < 0 over the cells' backgrounds.
- WezTerm draws no text in the exact color of the terminal's background, so such text on a picture gets a
  color that differs by 1.

On Windows, images pass through the ConPTY that WezTerm's nightly build of 2026-12-23 includes, but not the one of
its last stable release (20240203), where the query gets no answer and drawings are characters.

**Not built yet:** an `m.Image` as a picture.

## S5. Colors and attributes

The default style sheet is written in CSS colors through the same custom properties as the other
heads (`--h-text`, `--h-muted`, `--h-field`, `--h-accent`...), so app themes carry over. It has a
dark and a light palette and picks one from the terminal's background color (asked with OSC 11);
terminals that do not answer get the dark one. The page's own background is left transparent, so
the terminal's background shows, and `transparent` everywhere means the terminal's default color.
Colors are sent as 24-bit when the terminal supports it, otherwise as the nearest of the 256 or 16
colors.

Colors can be translucent, in two ways (`CellCombiner` mixes them):

- **A translucent `backgroundColor`** keeps the characters and lines behind the box, with their
  attributes and links, and mixes their colors toward the box's by its opacity. A cell holds one
  character, so text in the box replaces what is behind it (as do the spaces between its words, which
  keeps the words apart), but lines in the box join the lines behind it. An opaque background hides
  what is behind it.
- **`opacity`** makes a group of the box and what is in it, including its outlines. The combiner draws
  the group on a copy of the cell as if it were opaque, and mixes the cell with that. A character from
  behind shows through the cells that the box leaves blank. At 0, nothing is drawn. The alternative
  was to multiply an inherited opacity into each color. That would give other colors than CSS
  wherever a box in the group overlaps another, such as a text's background or a field in a panel,
  since the back one would show through the front one. A group collects into a list of the whole
  screen, since what is in a box can be outside it, so do not fade hundreds of boxes one by one.

Where a color must be mixed with one of the terminal's default colors, the default background counts
as the color that the terminal reported (or the assumed one), and the default text color as white or
black, whichever contrasts with that. A modal's backdrop instead leaves default colors alone (S4.6).

- Normal text: `--h-text`, about 80% brightness; bold text and headings: `--h-bright` (white, or
  black on a light background) plus SGR 1. Italic: SGR 3 plus a slight tint. `<m.Span
  class="code">` gets a background.
- Focus must be visible without a mouse, and it has one look everywhere (`SharedLooks` in
  `src/widgets/css/defaults.ts`): the focused element's background shifts, and its text becomes
  underlined without dimming. What has no background of its own (a check box, a radio button, a
  switch, a link, a slider, an Expander's header, a field's frame) gets `--h-field-focus`, which is
  tinted toward the accent and clearly brighter (dark palette) or bluer (light palette) than
  `--h-field`; what has one (a button, a stepper, a chosen segment, a switch that is on) mixes it 25%
  toward `--h-bright` while keeping its contrasting text color. A field's text is not underlined,
  and the terminal's own cursor sits in the focused text box (so input methods and screen
  magnifiers follow it). Items of lists, menus and tab strips, and the small buttons inside a field
  (`Button.reveal`: a password's eye, a date box's calendar), are highlighted in `--h-accent` instead.
  A Button is the exception: it has a thin frame, a `tight` outline, in every state, where it has
  room (S4.2). Unfocused, the frame is its face's color mixed halfway with what is behind it
  (`color-mix(in srgb, var(--h-btn-face), transparent 50%)`), dimmer than the face; focused, it is
  the face mixed 50% toward `--h-bright` (`SharedLooks.buttonFocusRing`), brighter than the face (on
  a light background, darker), so that it stands out more than its neighbors' frames where it shares
  cells with them. Its face keeps its color, and its text is underlined. Buttons
  that do not take the focus (`focusable={false}`, the state `unfocusable`: a calendar's days and
  arrows) are parts of something else that frames them, and have no frame; nor do the swatches of
  a PresetColors, which are radio buttons side by side, and whose focus still shifts their color.
  `Button.reveal` has none either, since the rows around it belong to other fields. While a
  focusable part of a field other than its control has the focus (a `Button.reveal`, or a unit
  picker in a NumberBox's `atEnd`), the field has the state `part-focus` besides `focus`, and a text
  field keeps its unfocused background and text color, so that the part's focus look stands out
  from the field instead of sharing its focus background.
- The underline's color goes out in the colon form `58:2::r:g:b`, which terminals that lack
  underline colors skip as one parameter; semicolon-separated parameters can make them interpret
  the `2` as faint text.

## S6. Input

### S6.1 Keyboard and focus

Tab and Shift+Tab move the focus through focusable host nodes (`tabIndex` as in the DOM: positive
values first in ascending order, then 0 in tree order); a Modal traps the focus. As in a dialog, the
first node in the Tab order takes the focus when it appears, unless something has had the focus
already (`autoFocus`), so that keys work from the start (`TuiOptions.focusFirst`; `renderForTest`
turns it off). Key events go to the focused node's path, capture then bubble, with
the DOM's `key` and `code` names. With nothing focused (with `focusFirst: false`, or on a page
without focusable nodes), they go to the outermost `c.Scroller` (in the top modal, if any), as a
browser's go to the document, so that arrows, PageUp, PageDown, Home and End scroll the page.
Ctrl+C exits unless a handler calls `preventDefault()` (a text
box with a selection copies instead) or text on the screen is selected (S6.5). The bindings below
are defaults that `renderTui`'s `keys` option can change.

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
  left corner; Windows Terminal takes the Menu key for its own menu, so only Shift+F10 works
  there); F1 hovers the focused element until the focus moves or F1 is pressed again (F1 is
  the traditional "help on this" key, and hover mostly shows help; GNOME Terminal keeps F1 for
  itself, so Ctrl+H and Alt+H do the same). A Field shows its tooltip or InfoTip bubble while it is
  hovered from the keyboard, so F1 on a TextBox shows its help, as the user asked. Ctrl+H is
  ambiguous in a legacy terminal: it sends byte 8, which some terminals also send for Backspace
  (and Windows Terminal for Ctrl+Backspace). So a text box takes Ctrl+H as "delete back", as
  readline does, and elsewhere it hovers; with the kitty keyboard protocol the keys are distinct.
- **The tell:** events that no pointing device made (keyboard context menus and keyboard or
  emulated hover) have `pointerType` '' and `pointerId` -1, as the DOM's Pointer Events
  specification gives a context menu opened from the keyboard. Code can tell a real hover by
  `pointerType === 'mouse'`.
- **Pointer mode** (S6.4, which replaced P8's hint mode) lets the keyboard drive a pointer, for
  elements that the keyboard cannot focus, such as SVG shapes and clickable rows.

A key (F12 by default) turns mouse reporting off and on, so the user can select text with
the terminal itself; Shift+drag (Option+drag on macOS) does so too while the mouse is reported.

### S6.4 Pointer mode

One key, F8 by default, enters pointer mode, in which the keyboard moves a simulated mouse
pointer. It reaches what Tab cannot: a table row with `onClick`, a shape in an `m.Svg`, a click
handler that the app put on a parent element, or a spot where the position clicked matters (the
up or down half of a stepper). Everything else is meant to be guessable, or shown by F1.

- **The pointer** is a cell drawn in reverse video (on top of "Esc/F1", and over a wide character's
  left half when it is on the right half; while it is on the caret, the terminal's cursor hides,
  since a block cursor would invert the cell back). It starts on the caret of the focused text
  field, else at the center of the focused element, or at the center of the screen if nothing has
  the focus. While the mode is on, "Esc/F1"
  blinks at the top right of the screen (blinked by a timer, since not every terminal has SGR
  blink); F1 opens an overlay that says what pointer mode is ("F8 took you to pointer mode, which
  simulates a mouse with the keyboard") and lists its keys, including "Esc: leave pointer mode".
- **Arrows** jump to the nearest *stop* (below) that lies wholly beyond the pointer in the arrow's
  direction and has a part in a 90° cone that way (from -45° to 45° inclusive around it). The cone
  starts as wide as the stop that the pointer is on (at the pointer if it is on none): distance to
  a stop's nearest point is measured in layout pixels along the arrow's direction from the pointer,
  and across it from the sides of the pointer's stop. Stops in line with the pointer's stop
  (overlapping it across the direction, as the fields of a column or the buttons of a row do) win
  over those off to the side; of two as near, the one nearer the pointer's column (or row) wins,
  then the smaller. The pointer lands in the middle of the stop along the arrow's direction, in
  exact pixels; across it, it keeps its column (or row) if that crosses the stop, so that it goes
  straight down a column of fields, and else goes to the stop's center. A stop out of view beyond
  the end of a Scroller counts too (unless something such as a modal covers that end): the
  Scroller scrolls it into view, clear of its scroll padding (S4.6), and the pointer lands on it
  (on its first row or column if its middle is still out of view). If the cone holds no stop, the
  Scroller under the pointer (not the widget under it, such as a NumberBox that the wheel would
  change) scrolls one row that way.
- **Shift+arrows** move the pointer one cell.
- **Hover:** once the pointer rests, the elements under it get hover events (`onPointerOver`,
  `onPointerEnter`...): after 1 s on a stop that takes clicks, after 0.3 s on a stop that only
  handles hover. Like F1's hover, they have `pointerType` '' and `pointerId` -1.
- **Clicks:** Enter or Space presses and releases the left button at the pointer, and Shift+F10,
  the Menu key or Shift+Enter (where the terminal tells it apart from Enter: the kitty keyboard
  protocol) the right button, as Shift+F10 and the Menu key ask for a context menu outside pointer
  mode (Windows Terminal takes the Menu key); so whatever is under the pointer gets the events, as
  from a mouse. Hit testing decides the target: jumping to a Field's center and pressing Enter
  clicks its text box.
- **Dragging:** holding a click or right-click key while pressing arrows drags, in terminals that
  report key releases (the kitty keyboard protocol with flag 2; see F7). In every terminal, Alt+arrows
  start a sticky drag, and Alt+Shift+arrows and Alt+Ctrl+arrows give the drag's events `shiftKey`
  or `ctrlKey`. During a sticky drag, Space or Enter releases the button, and Esc sends Escape to
  the app, then releases the button. Windows Terminal binds Alt+arrows (move between panes) and
  Alt+Shift+arrows (resize a pane) by default; we expect it to pass them on in a tab with one pane,
  to be checked.
- **The wheel:** `-` scrolls up, `=` and `+` (one key on US keyboards) down, `[` and `]` left and
  right, at the pointer.
- **Other keys:** a key bound to pointer mode always acts in pointer mode, even where the focused
  widget would take it (so `-` scrolls rather than typing a hyphen); other keys go to the focused
  widget, and the mode stays on, unless `printableCharsExit` is set, in which case a printable key
  leaves the mode and then goes to the focused widget. Tab still moves the focus. Esc (when not
  dragging) or F8 leaves the mode.

**Stops** are the elements that arrows jump to: every focusable element (`tabIndex` -1 too, so
that the options of a radio group or a segmented control, the tabs of a tab strip and the items of
a menu are stops, though Tab reaches only one of each), and a widget's root if the app gave the
widget pointer handlers (click, context menu, pointer down, up or move, or hover), or if the widget
says that its own pointer behavior has no keyboard equivalent. Handlers that Hydral adds only for
`:hover` styles do not count, and neither does pointer behavior that keys already cover (a
TextBox's caret clicks, a SplitPane's drag, a scroll bar's arrows). Each widget asks a helper of
the head and sets the host prop `pointerTarget` on its `Box` or `Text`. Of a stop and a stop inside
it with about the same area (within a cell on each side, as an editor's frame and its text box),
only the outer one counts. The core's `ElementProps.pointerTarget?: boolean` overrides the rule
(true adds a stop; false removes one, with the focusable elements inside it); other heads ignore
it.

**Settings** go in `TuiOptions.pointerMode`; the variants that the user wanted easy to choose are
"only Enter clicks; printable keys go to the focused widget" (`click: ['Enter']`), "Space and
Enter click; other printable keys leave the mode" (`printableCharsExit: true`) and the default,
"Space and Enter click; other printable keys go to the focused widget":

```ts
renderTui(<App/>, {
    pointerMode: {
        enter: ['F8'],
        leave: ['F8', 'Escape'],
        help: ['F1'],
        click: ['Enter', ' '],
        contextMenu: ['Shift+F10', 'ContextMenu', 'Shift+Enter'],
        wheelUp: ['-'], wheelDown: ['=', '+'], wheelLeft: ['['], wheelRight: [']'],
        printableCharsExit: false,
        // Runs before the keys above; returns true if it handled the key.
        onKey(e: ElementKeyEvent, pointer: PointerControl): boolean { return false; },
    },
});
```

`PointerControl` is what the built-in keys use too, so that an app can remap or add keys without
replacing the head: `x` and `y`, `moveTo(x, y)` and `moveBy(dx, dy)` (layout pixels),
`findStop(direction)` (the stop, where the pointer lands on it, and the Scroller that hides it, if
any), `press(button, modifiers?)`, `release()`,
`wheel(dx, dy)` (layout pixels) and `exit()`.

As built (host/pointerMode.tsx): the help overlay closes at any key; every event of pointer mode
(clicks and drags too, not only hover) has `pointerType` '' and `pointerId` -1, and pointer capture
works for that id; pointer mode has no long press; every move of the pointer sends `onPointerMove`;
during a sticky drag, plain arrows and Shift+arrows keep dragging, with the modifiers of the
Alt+arrow that started it; and a span inside a paragraph is a stop only where its paragraph's
center is (`getBoundingClientRect` gives a span its paragraph's area).

### S6.3 Text editing

`TextInput` (host layer) keeps the caret and a selection (in graphemes), and handles the usual
editing keys (arrows, Home, End, Ctrl+arrows by word, Backspace and Ctrl+H, Delete, Shift to select,
Ctrl+A, Ctrl+C and Ctrl+X through OSC 52), mouse clicks and drags, and bracketed paste. Where the
app sets the text (rather than the user typing it), and when the box first gets the focus, the caret
is at the end of the text, so that typing adds to it (a ComboBox relies on
this); a click puts the caret where it pressed. One line scrolls sideways to keep the caret in
view, and shows its start again without the focus, as in browsers; a TextArea wraps between
characters at its width, and shows its start until it first gets the focus. The terminal's cursor
sits at the caret.
The editors call the core's `useTextEditing` with it, as the other heads do with `<input>` and
`TextInput`.

Input is handled one event at a time, each as a discrete React update that renders before the next
event, since a terminal can send several keys in one chunk (fast typing, or a paste in a terminal
without bracketed paste) and each key's handler needs the state that the previous key left.

### S6.5 Selecting the screen's text, copying, and the clipboard

While the app reports the mouse, the terminal cannot select text, so the session selects it as a
terminal does (`host/selection.ts`, one selection per `TuiSession`), not as a browser does:

- A press of the main button on a cell where no node of the target's path (inside its layer: a
  modal's own backdrop handlers do not count) handles `onPointerDown`, `onPointerUp` or `onClick`
  starts a selection, and a drag selects cells in reading order, from the cell pressed to the cell
  under the mouse, with whole rows between. Holding Alt while dragging selects a rectangle. A
  double click selects a word (a run of letters, digits and `_`, of spaces, or of one other
  character) and a triple click a row; dragging after them grows the selection by words or rows.
  Pointer mode's drags (S6.4) select too, since they go through the same mouse handling.
- The selected cells show in reverse video (pointer mode's pointer, which inverts its cell again,
  stays visible in it). A press anywhere, Escape or any other key ends the selection; a resize too.
- Ctrl+C copies the selected cells' text, each row without trailing spaces, through OSC 52 (or
  `onClipboard`), and ends the selection. Whenever Ctrl+C copies, here or in a text box (P38), the
  bottom row says "Copied. Press Ctrl+C again to quit" (or "Copied" without `exitOnCtrlC`) for 2
  seconds, during which another Ctrl+C exits. Other input (a key, a press or a paste) ends the
  notice early, so that copying again soon after does not exit. With nothing selected, Ctrl+C
  exits at once, as before.
- **Copy aid (P39):** where the head believes that the terminal ignores OSC 52 writes, or with
  `copyAid: 'always'`, copying (`setClipboard`, by a key or by the app) shows the copied text on the
  whole screen (`host/copyAid.ts`), word-wrapped at its width, with mouse reporting off and the
  heading "Select with the mouse and copy with your terminal's copy key; Esc closes" (wrapped too).
  Arrows, PageUp, PageDown, Home and End scroll long text; pastes are ignored; Escape closes it, and
  so does Ctrl+C, which then shows the notice above, so that a text box that keeps its selection
  does not copy again and again instead of quitting. The session identifies the terminal at
  startup with the secondary device attributes (DA2, `CSI > c`), asked before the primary ones so
  that their answer comes first: VTE answers `65;version;1` (xterm set up as a VT525 answers
  `65;version;0`) and PuTTY `0;136;0`; a `VTE_VERSION` environment variable (set by VTE, but not
  forwarded by SSH) also counts. XTVERSION
  was left out, since DA2 tells these two apart and they would not answer it anyway. Behind tmux,
  which answers DA2 itself, the outer terminal stays unknown.
- **`useClipboard()`** (the core's, P12): `writeText` calls `setClipboard`; `readText` asks the
  terminal (`OSC 52 ; c ; ?`) and gets its answer, or undefined after `queryTimeout` (1 s by
  default) when none comes, as most terminals refuse reads by staying silent, or at once in a host
  without a terminal stream.

### S6.6 Console output

While a session draws on the process's own terminal, whatever `console.log` and its kin print
there would scramble the screen until the next full repaint. So such a session hooks the console
(`log`, `info`, `warn`, `error` and `debug`) and sends the calls to a `ConsoleSink`
(`TuiOptions.console`); on exit, after restoring the terminal, it gives the console back and lets
the sink print what it kept. The default sink, `holdConsoleOutput({ head: 100, tail: 100 })`,
keeps the first 100 calls and then the last 100, and prints a line saying how many it left out
between. An app can pass its own sink (one that also writes to the default's adds to the default
behavior), or `console: false`. Sessions on other streams, such as an SSH channel, and sessions
with `onFrame` leave the console alone, since its output cannot reach their screens. A hook that
someone installs after the session's keeps working when the session exits: the session's hook
then passes calls on to the previous console methods instead of being removed from under it.

## S7. Widgets

Each widget follows the core's contract and the HTML head's keyboard behavior (the terminal is
keyboard-first, so the HTML head, not the touch-oriented native head, is the model for behavior).
First guesses at looks, to settle while building:

| Widget | Look |
|---|---|
| TextBox, NumberBox, Select, ComboBox | a field background, one column of padding at each end; `▾` for drop-downs; a NumberBox's stepper is `▴▾` in a 2-column button |
| CheckBox, Switch, RadioGroup | `[x]`, `[ ]`; a 3-column track with the knob at one end (`  ●` on the accent color when on); `(•)`, `( )`; focus puts the mark and label on the focus background (S5) |
| SegmentedControl, ToggleButtons | options side by side on the field color, the chosen one in `--h-accent`; the focused one on the focus background, or the accent shifted toward `--h-bright` if chosen, underlined |
| Button | ` Label ` on the button color, in a dim frame of eighth blocks (a `tight` outline) where there is room; hover lightens it, focus brightens the frame and underlines the label, pressing darkens it |
| Slider | `━━━━━●──────`, on the focus background when focused |
| GroupBox, Expander | a box with the title in its top border (`┌─ Title ───┐`); a focusable `▸`/`▾` header |
| Tabs | `Name │ Other ×` over the strip's line, the chosen tab bright; the panels scroll in a `c.Scroller` when taller than their room |
| ButtonBar | `Save │ Open │ Close`, framed as one; the line before the focused button takes its frame's color, and its frame takes the line after it: `│ Open ▏` |
| Menu, Popup, Select's drop-down | a popup layer with a border, under or beside its anchor (the core's `placePopup`); menus show `✓`, shortcuts and `▸`, and a submenu opens beside its item with joined borders |
| Modal | a centered modal layer with its title in its top border (`┌─ Title ──┐`), at least 30 columns wide, over a darkened page |
| ListBox | one row per option (cut with `…`), at most 10 rows, virtualized through the core's `useRowPlan` |
| InfoTip | `ⓘ`, with a bubble in a popup layer on hover, focus or F1 |
| SplitPane, Draggable | a one-cell `│` or `─` separator that drags by whole cells; arrow keys move it 10px |
| Separator | a `─` row in a column, a `│` column in a row |
| m.Svg | its `fallback`, if it has one (such as `▁▃▅▇` for a sparkline, since a drawing needs many cells); otherwise the drawing, as the characters that look most like it (S4.7, D11), with its `s.Text` as ordinary characters |

## S8. Demo

`npm run demo:tui` runs the demo in the current terminal (`-- --inline` runs it below the prompt).
It shows the HTML head's `DemoPage`, made head-neutral by replacing its few HTML elements with
`m.Span`, `m.Heading` and `c.Div`, after a terminal-specific introduction (headings and the keys).
Later (M4), `npm run demo:tui -- --ssh 2222` would serve it over SSH with the `ssh2` package
(`ssh -p 2222 localhost`): an SSH server that runs the app for each connection instead of a shell.

## S9. Milestones (M1, M2, M3, M5 and M6 are built)

- **M1. Host layer and the basics:** input parser, capabilities, `CellBuffer` and differ,
  reconciler, quantizer, Yoga layout, painter, focus, mouse events and the emulation of S6.2,
  `TextInput`; widgets: containers, `m.Span`, `m.Heading`, Button, Field, TextBox, TextArea,
  NumberBox (with stepper), CheckBox, Switch, RadioGroup, SegmentedControl; the demo in the current
  terminal. P6 (shared styling) lands here.
- **M2. Overlays:** layers, Popup, InfoTip, Menu, MenuButton, ContextMenu, Modal, MessageBox,
  Tabs, Select, ListBox (virtualized through the core's `useRowPlan`), ComboBox, ToggleButtons,
  CheckBoxGroup.
- **M3. Layout widgets:** Scroller and scroll bars, SplitPane, Draggable, Slider, GroupBox,
  Expander, Separator, Stepper.
- **M4. Extras:** the SSH demo server, pointer mode (S6.4, built), `m.Svg` (built).
- **The terminal inspector** (`src/workbench/`, 2026-12-24), which `npx @loyc/hydral-tui` runs. The user: "rather
  than just a demo I would think it should help users of hydra-tui in some way while incidentally being a demo".
  So it shows the input that apps get and what the terminal supports, beside a page of widgets. Its session is a
  `TuiSession` that logs what its own `dispatchInput` and parser get, so that the log cannot differ
  from what apps get.
- **M5 (if wanted). Inline mode:** rendering in the normal screen below the shell prompt (as Ink
  does, for CLI wizards) instead of the alternate screen; the app grows with its content, scrolling
  the screen up, but no taller than the screen (the root gets a `maxHeight`), so that a
  `c.Scroller` with `sizing="fit"` scrolls the rest.
- **M6. Seams for a browser host.** The reference manual shows this head's live demos in a
  browser without a terminal emulator: a browser host (`TuiBrowserHost`, in
  `@loyc/hydral-tui/browser`) renders each frame's `CellBuffer` as a
  `<pre>` of styled spans, and turns DOM `KeyboardEvent`s and `PointerEvent`s into `KeyInput`s and
  `MouseInput`s itself. For that:
  - **Frames without a stream:** given `TuiOptions.onFrame(frame: TuiFrame)`, the session passes
    each frame's `buffer` and the focused field's `caret` to it, writes no escape sequences and
    asks nothing at startup (the host gives `background`, `columns` and `rows`).
    `TuiOptions.onClipboard(text)` takes copied text instead of OSC 52.
  - **Decoded input:** `TuiApp.dispatchInput(input: TerminalInput)` skips the parser of escape
    sequences; `input` is optional with `onFrame`. It ignores modifier and lock keys pressed alone,
    matching the terminal input parser, so that holding Alt or pressing Ctrl (for Ctrl+C) does not
    end the selection. `TuiApp.resize(columns, rows)` sets the size.
  - **Nothing Node-only unless asked for:** the session reads `process.stdin` and
    `process.stdout` only for missing streams without `onFrame`, `process.env` only to choose a
    color depth for an output stream, and adds its `exit` listener only where `process` exists.
    Frames and timers use `scheduleSoon` (scheduling.ts: `setImmediate` where it exists, else
    `setTimeout`), and OSC 52 encodes with `btoa`. A test renders through `onFrame` and
    `dispatchInput` while reading the process's streams or environment throws. A Vite build of a
    page that renders a TextBox this way, Yoga's WebAssembly included (`yoga-layout/load` embeds
    it), ran in headless Chrome.
  - **Exports:** `CellBuffer`, `Cell`, `Attr` and `TuiFrame`, besides the input types and
    `defaultColor`. A `Cell` whose `ch` is `''` is the second half of a wide character, which a
    host's `<pre>` must skip.

## S10. Decisions

The user's answers (2026-12-20), quoted:

> I pick P1 and P5.

> It would be great to show the current widget's tooltip or InfoTip when the user presses F1, but
> the latter wouldn't be a hover on the focused element per se. Can we allow Ctrl+H instead of
> Alt+H or is it reserved for backspace? Otherwise your D3 proposal sounds sgtm.

So F1 on a Field shows its tooltip or InfoTip (S6.2), and Ctrl+H joined F1 and Alt+H. The user also
asked for the other label placements (labels on top take three rows, one blank; border mode two,
with box-drawing characters), for the controls of a form to share one width as in the HTML head,
and dropped the request to use colors instead of bold and italic (F2).

**D1. What the host layer is built on.** Chosen: P1.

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

**D2. When pixels become cells.** Chosen: P5.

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

**D3. How users without a mouse hover and right-click.** Chosen: the proposal, with Ctrl+H. S6.2
proposed F1 (or Alt+H) to hover the focused element, Shift+F10 or the Menu key for its context
menu, and hint mode later. The alternatives were making the focused element hover automatically
(simple, but every tooltip would pop up while tabbing through a form), or a keyboard-driven
pointer (arrow keys move a pointer; slow to use).

Decided without asking (revisit if wrong): the package name `@loyc/hydral-tui`; an async `renderTui`
(S1); one cell = 10×20 layout pixels in public APIs (S3.2); colors from CSS and `--h-*` variables
with dark and light palettes (S5); the HTML head's keyboard behavior (S7); `double` added to the
core's border styles (and `hidden`); full-screen (the alternate screen) by default, inline mode as
an option (M5).

**D5. Selecting and copying the screen's text, and the clipboard** (2026-12-21). On P12, a
`useClipboard()` in `@loyc/hydral/react` (`writeText(text)`, `readText()` getting undefined where
refused), a hook because one terminal-head process serves many terminals:

> I approve P12.

On whether the head selects static text itself, as a terminal does or as a browser does:

> I would choose "as a terminal does"; what a browser does is complicated and a user is used to
> terminal's behavior. Ideally, holding Alt switches to a rectangular selection.

On Ctrl+C copying, and terminals that ignore OSC 52:

> (1) Ctrl+C normally quits and if Ctrl+C copies, user still needs a discoverable way to quit, (2)
> If that's not supported in terminals, we could show the text on a full screen as a copy aid (I
> mean, maybe not all the selected text is visible).

So S6.5: P38 (the "Copied. Press Ctrl+C again to quit" notice), P39 (the copy aid) and P36 (the
demo's introduction mentions Shift+drag). Decided without asking: each head supplies the clipboard
as a `useClipboard` hook in its `Head` object, which `initUi` installs, beside the registries; the
notice ends early at other input; any key ends the selection, as in Windows Terminal; copying ends
it too.

**D4. How keyboard users point at what Tab cannot reach** (2026-12-21). Proposed: P8's hint mode
as in Vimium, with labels such as `SA` drawn over every clickable element, and three ways to pick
an action (P9: click by default, the hover and context-menu keys switch the action; P10: Shift on
the label's last letter for a context menu; P11: a label only points, existing keys act). The
user's answer:

> Hint mode (odd name, how about "pointer mode"): [...] "typing sd clicks the stepper": (1) The
> stepper has two directions (2) SD is super weird as a way of clicking. I want only one key to
> learn, the one to enter the mode; everything else should be intuitive or discoverable. I'm
> thinking arrow keys that by default move around to things with event handlers, with auto-hover
> after 1 second on clickable/pressable items and 0.3 seconds on things that have only a hover
> handler, and space/enter to "click mouse", menu button to right-click; [...] I'd suggest letting
> user press arrows while holding space/enter/menu to "click and drag", if not maybe we can support
> Alt+Arrows for the same effect (Alt+Shift+Arrows for shift-dragging and Alt+Ctrl+Arrows for
> ctrl-dragging). Also I'd propose shift+arrows for moving the "mouse" square one cell in any
> direction. [...] When "dragging" user can press Space/Enter to release mouse button or Esc to
> send the escape key to the app and release mouse button.
> - Default arrow behavior: [...] search outward in a cone (90° sweep [...]) and always move
>   pointer to the closest element by distance.
> - Pointer location: when moving with plain arrows, put pointer on the middle of the element
>   (exact px)
> - Mode indicator: when in this mode, blink "Esc/F1" at top right/left of the screen [...]. F1
>   shows an overlay [...] and lists available keys including "Esc: exit pointer mode"

Which elements are stops (P33 proposed widgets' roots with the app's pointer handlers, plus a
`pointerTarget` prop to override):

> ideally: elements with user-defined mouse or pointer handlers other than mouseover [...] or
> hydra-defined handlers that don't do something the keyboard does already... hmm maybe there
> should be an aria-like prop for this.

The wheel: "how about the -, + and = keys in pointer mode?" Character keys, since Space clicks
(P30 proposed that printable keys leave the mode; P31 and P32 kept them in it):

> the app developer could pick between two or three behaviors [...]: in one, only Enter clicks,
> and printable keys pass through to focus; in another, space and enter click, and other printable
> keys leave pointer mode; in a third, space and enter click, and other printable keys just go to
> focused widget. How about two settings like: printableCharsExitPointerMode: boolean (default
> false), clickKeys (default space and enter).

On the settings' shape (proposed as `keys: { pointerMode, click, wheelUp... }` plus `pointer:
{ printableCharsExit, onKey }`):

> this suggests keys are orthogonal to pointerMode, so... I'd title the whole thing pointerMode

So S6.4: one key enters the mode, arrows jump between stops, keys bound to the mode act in it and
other keys go to the focused widget, and everything is set in `TuiOptions.pointerMode`.

After trying it in the demo (2026-12-21), with stops limited to elements that take clicks but not
the focus and arrows measuring to stops' centers:

> As for pointer mode, it acts very weird. Sometimes down arrow goes to the next control down,
> sometimes it goes to empty space instead, sometimes it jumps over numerous focusable widgets,
> sometimes the little square indicating current position becomes invisible; I don't know where to
> begin. I realize the biggest problem is that I was wrong before to suggest it should only stop on
> clickable-but-not-focusable things, because it feels too weird that way. Example: if Name has
> focus (Tank 7) F8 puts the pointer on middle of textbox (So far so good, although I think a
> better starting point would be the cursor's location). I press down once and it goes straight
> down to the dropdown button of "Inspected". I press up and it goes to "Show" (on Access code)...
> let's add focusables to the set it can jump to and see how much that improves the UX.

So focusable elements became stops and the pointer starts on the caret. The causes found, and what
replaced them (S6.4 as it stands): Down "went to empty space" because, with no stop in the cone,
the page scrolled under a pointer that stayed put (and the wheel went to whatever was under it); a
cone measured to centers from the pointer is narrow (two columns per row), so a wide field whose
center was off to the side, or a narrow checkbox beside the pointer's column, fell outside it and
the arrow jumped over them. Hence: distance to a stop's nearest point, the cone from the edge of
the pointer's stop, stops in line first, landing in the pointer's column, and scrolling a stop into
view. The pointer could vanish on the right half of a wide character (which terminals do not
draw), under "Esc/F1", and under a block cursor; the demo's text has no wide characters, so which
of these the user saw is not known.

**D6. Four changes after trying the demo in Windows Terminal** (2026-12-21).

> oops, menu button is intercepted by Windows Terminal. Other ideas for right click?

So pointer mode right-clicks with Shift+F10 too, the key that asks for a context menu outside
pointer mode, and with Shift+Enter where the terminal tells it apart from Enter (S6.4).

> if the initial page is mostly text, maybe up/down should just scroll, requiring Tab to reach a
> widget. But a page where even the arrow keys initially do nothing is never useful AFAICT.

So with nothing focused, keys go to the outermost Scroller (S6.1).

> You can't tell when the unit selector inside the volume widget has focus, likely because the
> outer textbox is treated as also having focus and it lights up the same space in the same way.

So a Field has the state `part-focus` while a focusable part other than its control has the focus,
and a text field keeps its unfocused background then (S5).

> we could use `⡇` and `⢸` on the edges of buttons to represent focus, or more generally,
> represent a "dotted border" with Braille. How hard?

A first version drew outlines in braille on a box's own edge cells (`⡇Save⢸`). The user's answer:

> IIUC there's code somewhere that combines margins, padding and borders together and then draws
> borders if it can. _Drawing_ an outline is conceptually the same as drawing a border or any other
> rectangle for that matter. So if it works like I imagine it should, I'm not sure that this per se
> needs any code specific to outlines/focus other than adding support for drawing outlines rather
> than not drawing them.
>
> The original TUI agent drew something with "eighth blocks" but I don't see them in the UI
> anywhere. Drawing focus rectangles (made of four lines = four small rectangles) in same color as
> button might look even better as a way of focusing buttons, and the demo buttons do have blank
> space around them.
>
> Then, rendering "dotted" lines with braille characters would be an optional next step

So the painter draws outlines with the border's code, outside the box (S4.2); the `tight` style,
in eighth blocks, is new; and a focused Button has a tight outline in its own color (S5). Braille
for `dotted` did not fall out of the border's code (which drew `dotted` as `┈` `┊` then), so it was
left out (D10 added it). The first tight outline put each eighth block on the far side of its cell, leaving a gap;
the user found it "backward", so tight lines hug what they surround, for outlines as for borders.

**D7. Drop-downs in the terminal** (2026-12-21). Fields' popups follow docs/design/widgets.md,
"Drop-downs of fields"; the terminal adds two things, for which the user said:

> when up/down arrows are not handled by Select's dropdown, the page scrolls but the dropdown stays
> in the same place, which looks weird.

So an open list uses ArrowUp and ArrowDown even at its ends, instead of letting them reach the
Scroller around the field, and a popup layer follows its anchor: `usePlacement` asks the session to
call it after every layout (`TuiSession.watchLayout`) and places the layer again if the anchor
moved, as when the page scrolls under an open popup. Also, Tab renders what the key's handlers
changed before it moves the focus, as a browser runs React's updates before its default action, so
that Tab from a field closes the popup before the focus could move into it (a ColorSelect's
ColorChoice has tab stops).

**D8. Who owns a cell that two edges want, and a frame on every button** (2026-12-21; D10 replaced the
rules for who owns a cell). Until then
an outline took part in no run: the painter drew it afterwards into blank cells, and where two
rings wanted one cell (two buttons one column apart: the left one's `▏`, the right one's `▕`), the
first painted won. The user, earlier:

> these buttons would look better if they got the eighth blocks all the time [...] if the buttons
> had dimmer-colored borders by default, and the focus rect used a brighter color than the button
> face, it would give the necessary focus highlight

P44 proposed that outlines join the runs and ask the quantizer for a cell, as a border does, that
the side that brings more pixels to the run gets a shared cell, that sizes do not change, and that
`zIndex` can override, so that `Button:focus { zIndex: 1 }` wins:

> P44 sounds right, do that.

Correcting the proposal's words, "An outline adds no pixels":

> it does. you mean it doesn't change the layout

On the tiebreak:

> I realize now that using zIndex / draw order is a better tiebreak than "arbitrarily". But [...] I
> would say that the _thicker_ UI element should win: if widget A would be drawn with an
> eighth/quarter and widget B would be drawn with a half, widget B wins. The zIndex/draw order
> tiebreak comes in when they produce characters of the same thickness.

On two half blocks that want one cell:

> and of course if they both want a half block, that means the background between them gets
> nothing and they each get a half, right?

So Q8, Q9 and the rules of S4.2: edges that fit in one cell share it, and otherwise thickness, then
`zIndex`, then pixels, then paint order decide; every Button has a dim frame that brightens with
the focus (S5). The quantizer weighs the outline's pixels; the painter, which knows where cells
landed (after wrapping, absolute positions and scrolling), records claims and decides, since a
decision in the quantizer's run coordinates could not see the cells that Q3's splits and Yoga
place. Decided without asking (revisit if wrong): a light line counts as thick as an eighth block;
a ring never takes its ancestors' edges (without that rule, the buttons of a Modal or a calendar
took the cells of the popup's border, since their sides bring more pixels than a 1px border);
buttons that do not take the focus, and a PresetColors' swatches, have no frame (a calendar of
framed days was a grid of `▕ 6  ▕ 7`); a ButtonBar colors the line before its
focused button like the frame. Spacing between buttons is the app's (the demo's rows of buttons
have no blank rows between them, so their frames show only where rows above and below are blank);
whether the head should add some is to be decided after looking at the demo.

**D9. Boxes in text, and strings in boxes** (2026-12-22, decided without asking). Either one used to
throw an error in the reconciler, which blanked the whole screen; porting agentic-react-chat ran
into both. Now neither does:

- A `Box` in a `Text` is an item of the paragraph (S4.6). Limiting it to one row would have saved
  little code (`TextLine.height`, and `getPlacedLines`, by which layout, painting and hit testing
  agree on where a line is) and would have cut off drawings and bordered boxes. What it cannot do: it
  does not break across lines; there is no `vertical-align`; a `c.Div` in an `m.Span` flows as any
  other box, although HTML would give it lines of its own; and the text inside a box in an `m.Link`
  is not part of the terminal's hyperlink (OSC 8), although clicks on it reach the link.
- A string whose parent is a `Box`, because a component such as `c.Html` returned it where the
  container's `wrapBareText` could not see it, gets a `Text` of its own from the reconciler, with the
  text style of the box, as `provideToBox` gives a string that it sees. This covers every component,
  unlike wrapping the fallback in `c.Html`. The string does not join the text beside it in a `c.Div`:
  each is a paragraph.

**D10. A display list, resolved cell by cell** (2026-12-28; S4.7). While discussing how
to draw images and shapes, the user proposed to replace the painter:

> The rasterizer "draws" into "cells" which are just arrays of things to draw in the order to draw
> them. [...] A helper function that the backend can call provides for combining these arrays to
> produce plain RGB image cells. There are two backends, plain and simpleKitty. [...] I know it might
> clash with the existing design, but I'd like to try this design because by so doing, it would be a
> design I fully understand.

> I'd just have the plain-text backend use the helper function, which yields 8x4 pixels. Then the
> backend just needs to (i) check whether all pixels are the same (simple case) and (ii) when they are
> not, use a scoring system to decide the best character to represent those 8x4 pixels.

A prototype with 162 masks for 60 characters told every line character from the others, and drew the
borders of popups right without rules for them. It was proposed to compare colors rather than
brightness, and to treat nearly equal pixels as equal. The user rejected both:

> the vanishing effect only occurs if the colors are perceived as equally bright, which is super rare. I
> would handle that with some kind of special case code [...]. We only get two colors in total, so the
> output of any detailed color analysis is unuseable. Likewise, I would drop adjustment number two.

Changed from the user's proposal: a border is one entry rather than four rectangles, and a character
is an object rather than one number, which had no room for attributes, links and graphemes of several
code points. The rules of D8 for a cell that two edges want go away: where no character shows both, the
scoring decides, which favors the one with more contrast, normally the focused button's frame. On two
buttons' frames that meet in one cell, the user said that it "should turn out OK? We'll see".

While it was being built, the user decided:

- **Every mask is a candidate in every cell.** The proposal was to try lines only where a line was
  drawn, since they can put specks on the edges of filled shapes: "I don't think we need this."
- **Lines are not snapped to whole pixels.** The proposal was to snap them, so that thin lines keep
  their color. The user preferred some faintness, and `LightLineBoost`:

  > I think some faintness is OK, but the bigger problem is that the mask sort of misrepresents the
  > character's thickness, making │ seem like it's a quarter-cell wide when it's actually more like
  > 1/5 or 1/6. [...] Maybe a postprocessing step could brighten up faint box-drawing chars by 25%

- **Dotted lines are braille.** The proposal was to replace `─` with `┈` afterward, as dashes were
  thought too fine for the pixels:

  > we just need to ensure that the thing that draws dotted lines gives us on-off-on-off
  > consistently, then support the braille characters from 2800-28FF as masks with four versions again

- **A mask is one number**, and one search finds both a mask and its inverse:

  > let's write the masks in binary with `0b...` with all 32 pixels in a single number so there's less
  > than 1000 numbers in all. And note that if all the errors come out really high, we can invert
  > them: if the error scores a perfect 32.00, that means it's a perfect match for reverse video.

  It was proposed to drop the 0.25 allowance at edges for the sake of a fast search. The user kept it,
  since it "doesn't require an extra mask array as it can be computed too with SWAR math".

After seeing it, the user kept thin borders faint ("I choose P54"): a 1px border gets about half of its
color, and a 4px one 80%. The proposal was to round the widths of lines to whole pixels, which would
have made 1px and 2px borders look the same.

Decided without asking, because the first design did not work (revisit if wrong): the color behind
lines and characters is that of the last fill that reached the cell, rather than the most common
one, which gave a popup's border the page's background on some sides; spaces are entries; colors are
never swapped where the background shows, since two frames that met became an inverted `┠`; a
translucent `tight` outline leaves a border's cells alone; double lines are at least 7.5px wide, since
the gap of a 3px one is thinner than a pixel; and fills have no corner radii, since no widget in a
terminal needs them.

Left out for now, to limit complexity: sixel (Windows Terminal's only image protocol, but it cannot
draw under text, and needs palettes and tracking of covered images), kitty's Unicode placeholders,
and borders in the image.

The first design of `simpleKitty` put the image at a "very deep" z-index, where the background colors of
other cells would hide it. Since WezTerm has no such layer, the user changed it to z=-1 with an image that is
transparent wherever no picture shows, which makes popups right in every terminal.

**D11. resvg draws `m.Svg`** (2026-12-28). The proposal was to write a rasterizer for
common shapes, since hit testing needs their geometry anyway. The user preferred a library, as "SVG is
complex", and chose the WebAssembly build of resvg (`@resvg/resvg-wasm`, 2.5 MB). Its native build was
up to 4 times faster, but needs a file per platform and cannot run in a browser. A drawing is drawn
once and cached, and cells sample it; it is drawn again only when it changes. Which shape is at a point
comes from a second picture, drawn on demand, in which each shape has its own color and no smoothing.
`s.Text` becomes characters of the terminal, because letters would be unreadable at this resolution.

As built:

- `cells/resvg.ts` is the only module that knows resvg. `cells/rasterizer.ts` imports it for the first
  drawing, which appears a moment later. If it cannot load, drawings stay blank and one warning says why.
- `host/svgMarkup.ts` writes the drawing's nodes as SVG, `host/svgLabels.ts` lays out its text, and
  `host/drawing.ts` (`Drawing`) caches the pictures and answers `DrawingHandle`'s questions.
- resvg crashes when an element with an opacity, a clip or a mask has nothing inside the picture, so
  `writeElement` puts an invisible dot in each. It does not know all of CSS's color notations, so colors are
  rewritten as `#rrggbb`.
- The picture for hits has 5 by 10 pixels per cell, in which lines are at least 3 layout pixels wide.
  A click on a cell hits the shape at its center or else the nearest one in the cell with a pointer
  handler, as a thin line rarely crosses a center. `hitTestAll` and `contains` draw one pixel per shape.
- A drawing may use every character that has a mask. The user compared this with blocks only, and with
  blocks and braille, and chose it.
- `s.TextPath` draws nothing, and text ignores its font size and rotation. Text shows on top of shapes
  that come after it, and clips do not cut it.
- A clip or mask in `objectBoundingBox` units is wrong, since the dot enlarges the box.

The plain backend draws at 4 by 8 pixels per cell, the size of its masks. `simpleKitty` uses 5 by
10 by default, "freely settable (eg 6x12 is a good choice too)", so that a pixel is 2 by 2 layout
pixels. A chart that filled 160 by 50 cells took 17 ms to draw and 90 KB to send at 5 by 10, against
34 ms and 161 KB at 8 by 16.
