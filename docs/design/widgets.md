# Widgets and heads

`@loyc/hydral` defines what widgets do; a *head* such as `@loyc/hydral-html` renders them. Code
that should work with any head (agentic-react-chat, for example) renders widgets through the
registries in `@loyc/hydral/react`; an app that uses one head can import that head's widgets
directly.

```tsx
import { holdProps } from '@loyc/hydral';
import { e, initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

initUi({ heads: htmlHead });
const t = holdProps(tank, ['name', 'volume']);
<e.TextBox label="Name" value={t.name}/>
<e.NumberBox label="Volume" value={t.volume} unit={barrels} min={0}/>
```

## What goes where

- **`@loyc/hydral`** (does not import React): `Holder`, `ReadOnlyHolder`, `Codec`, and the `hold*` functions, `Message` and
  `ValidationIssues`, `Unit`, number parsing (`parseNumericInput`, `formatNumber`), dates and
  times as text (`parseDateInput`, `formatTime`, `combineDateAndTime`...; see "Dates and times"),
  colors as numbers and # codes (`parseColorCode`, `convertHslaToColor`, `ColorBlindPresets`...; see "Colors"),
  generic geometry types (`PointOrRect`, `EdgeRect`, `Insets`, `Size`, `Direction`, `Matrix2D`), the
  `ReactivityAdapter` and what uses it without rendering (`runInAction`, `box`, `makeReactiveState`), and
  translation (`t`, `makeTranslator`, `widgetTranslations`; see translation.md).
- **`@loyc/hydral/react`**: the app-facing component contracts (props types), `ComponentExtras`,
  the registries, `initUi`, `installTheme`, the contexts, holder hooks such as `useHeldState`,
  `reactive` and `Observer`, `MessageBox`, and portable SVG/drawing types. React is an
  optional peer dependency of `@loyc/hydral`: this subpath, `/impl`, `/jsx`, `/mobx` and all heads need it.
- **`@loyc/hydral/impl`**: the implementation toolkit for head authors and low-level components:
  head-neutral `*Logic` hooks (`useTextEditing`, `useNumberEditing`, `useField`, `usePasswordReveal`,
  `useListEditing`, `useSplitPane`, ...), layout/virtualization helpers, styling engine integration,
  and internal utility types (`nully`, `Optionalize`, `CoreStyleProps`, `ControlAria`, `UntypedEditorProps`).
- **`@loyc/hydral/mobx`**: `mobxReactivityAdapter`.
- **`@loyc/hydral/css`** (does not import React): the style language, `StyleEngine` for heads that
  do not render with a browser, and `compileStyleSheets` for heads that do (see css-engine.md).
- **A head** renders: it calls the core's hooks, forwards platform events to them, measures, and
  styles. Behavior that every head needs belongs in the core.

## Registries

The registries are `e` (editors), `c` (containers), `m` (misc) and `s` (SVG elements). See
`Editors`, `Containers`, `MiscComponents` and `SvgElements`. Until `initUi()` fills them, their
entries throw an error that says so. `initUi({ heads: [htmlHead, { e: { TextBox: MyTextBox } }] })`
installs a head and replaces one of its widgets. When it installs others later, it first calls the
functions that the old heads' `setUp` returned, so that a head can remove its theme. `initUi`'s options (`UiOptions`) also take a
`ReactivityAdapter`, the user's language and translators, as in `initUi({ heads: htmlHead,
reactivity: mobxReactivityAdapter, language, translators: [makeTranslator(appTranslations)] })`.
Each setting left out keeps its current value. `heads` replaces everything that earlier heads
provided, so that a call gives the same result whatever came before it, except for the widgets that
modules added with `setRegistryDefaults` when they were imported.

- **Library widgets reach other widgets only through the registries**, so that replacing an
  entry changes every widget that uses it. For example, every editor renders `<m.FieldEditorFrame>`.
- A registry entry *is* the head's component, not a wrapper, so `<e.TextBox/>` costs the same as
  the head's own `<TextBox/>`. Importing from a head ignores replacements, by design.
- A package can add a widget by augmenting a registry interface with an *optional* entry and
  defining its props type. Another head offers a compatible widget by importing that props type
  (types only) and registering its own implementation. Neutral code checks that the entry exists.
- **The clipboard:** a head provides a `HeadClipboard` (`writeText(text)`; `readText()`, which gets
  undefined where it is refused; and `writeBlob(blob)` where the platform can) as `Head.clipboard`,
  which `initUi` installs for `copyToClipboard()` and the like (`src/platform/os-services.ts`) and
  for `useClipboard()`. A head can also provide a hook, `Head.useClipboard`, since one terminal-head
  process serves many terminals: outside a component, that head can only copy if it has just one
  terminal, or else it would have to guess whose clipboard is meant. The HTML heads use
  `navigator.clipboard`; the terminal head OSC 52, or `onClipboard` in a host without a terminal,
  and reads by asking the terminal (OSC 52), which most terminals refuse by not answering; React
  Native has no clipboard of its own, so the app gives the native head a module once
  (`setClipboardModule` with `@react-native-clipboard/clipboard` or `expo-clipboard`), and until
  then writing does nothing. Without a head that has one, writing does nothing.

**Generic editors** (`GenericEditors`, in `genericEditors.ts`) are entries of `e` named after a type of value, such as
`e.Boolean` and `e.Number`, for code that leaves the choice of widget to the app. Each renders
another entry (`e.Switch`, `e.NumberBox`), which it looks up when it renders, so that replacing that
entry changes the generic editor too; heads do not provide generic editors. A generic editor's props are the intersection of
those of the standard editors of its type (`NumberProps` is `NumberBoxProps & SliderProps &
StepperProps`), including the props that heads add, except that `e.String` takes neither `isPassword`
nor `unit`, which a TextArea cannot honor. An editor may ignore a prop only if the user can still see
and store the same values, as `test-kit/aliasScenarios.tsx` checks.
The modules of plain widgets declare the generic editors of their types (`e.Date` comes with `dateBox`).

**Plain widgets** are made only of registry widgets (`e.TextBox`, `c.Popup`, `m.Button`,
`e.ListBox`...), so they work in every head without head code. Each has a module of
`@loyc/hydral/react` that registers it when imported, as `import '@loyc/hydral/react/dateBox'` does
for `e.DateBox`. Importing the module

1. puts its widget (`PlainDateBox`) in the registry with `setRegistryDefaults(head)`, as a default
   that a head given to `initUi`, before or after, replaces (a head may provide a native date
   picker, say); and
2. adds a *required* entry to the registry's interface (`Editors.DateBox`, by declaration merging),
   so that `<e.DateBox>` is a type error in an app that does not import the module, and needs no
   check in an app that does. At run time, the entry throws an error that names the module until
   it is imported.

So an app bundles only the plain widgets that it imports. (Registering them all by default would
put every one in every app, since React Native's Metro bundles every module that a registry could
load, even through `import()`.) `import '@loyc/hydral/react/plain'` registers every plain widget,
each loaded when it first renders (`lazyWidget(load, fallback?)` wraps React's `lazy` in a
`Suspense`), so that web bundlers put each one in a chunk of its own; in React Native, import each
widget's module instead. The package's `sideEffects` field lists these modules, so that bundlers
keep them, and `sideEffects.test.ts` checks that it is complete. The modules are `dateBox`,
`timeBox` and `dateTimeBox` (which reuses the other two's pickers, and so registers them too), and
`presetColors`, `colorWheel`, `colorBar`, `colorChoice` (which registers those three) and
`colorSelect` (which registers `colorChoice`).

### HTML outside the widgets: `c.Html`

`c.Html` is the escape hatch for HTML features that the widgets lack, such as floats, iframes,
terminals, raw `<svg>` markup and DOM refs. Heads that render to the DOM (the HTML head and
`@loyc/hydral-html-3d`) render its `children`, which may hold HTML elements; other heads, such as React
Native's, render its `fallback`, which must be head-neutral (in React Native, a bare string in it
needs a text ancestor, as for any component). It adds no element of its own.

```tsx
<c.Div>
    <c.Html fallback={<c.FlexRow style={{ justifyContent: 'flex-end' }}><m.Span>{note}</m.Span></c.FlexRow>}>
        <div style={{ float: 'right' }}>{note}</div>
    </c.Html>
    {paragraph}
</c.Div>
```

`isHtmlHead()` says whether the installed head renders HTML, so that head-neutral code can skip
work that only HTML needs. A head says so with `rendersHtml` (`htmlHead` has `rendersHtml: true`
and `nativeHead` `rendersHtml: false`); of the heads in
one `initUi({ heads: [...] })`, the last that has it decides, so overrides such as
`{ e: { TextBox: MyTextBox } }` can leave it out.

## Events

Every widget takes the handlers of `ElementEventProps` (in `events.ts`) on its root, and SVG shapes
take the pointer handlers. Their names, fields and order follow the DOM's. The HTML head passes
browser events through, adding `pointerType` and `pointerId` to React's context menu events:

- Pointers: `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`, `onPointerOver`,
  `onPointerOut`, `onPointerEnter`, `onPointerLeave`, `onClick`, `onContextMenu` and `onWheel`.
  The event (`ElementPointerEvent`, `ElementMouseEvent`, `ElementWheelEvent`) has client and page
  coordinates, `button`, `buttons`, the modifier keys, `pointerId`, `pointerType` and a
  `currentTarget` with the pointer capture methods.
- Touches: `onTouchStart`, `onTouchMove`, `onTouchEnd` and `onTouchCancel`, whose event
  (`ElementTouchEvent`) lists every finger, as the DOM's `TouchEvent` does: `touches` (all fingers
  down), `targetTouches` (those that started on the same element) and `changedTouches`. Use them
  for gestures of several fingers, such as pinching; pointer events report one finger at a time,
  and their `isPrimary` is true only for the first finger.
- Keys: `onKeyDown` and `onKeyUp` (`key`, `code`, `repeat` and the modifier keys).
- Focus: `onFocus` and `onBlur`, which bubble, as `focusin` and `focusout` do: an editor's
  handlers see its control get and lose the focus.

Every bubbling event also has a capture-phase handler, such as `onPointerDownCapture`. Capture
handlers run from the outermost widget inward, then bubbling handlers from the target outward;
`stopPropagation()` skips the rest. An editor's handlers go on its frame (`m.FieldEditorFrame`).

**Default actions.** Where a widget handles an event itself, the user's handlers (on the widget and
in escape hatches such as `htmlDiv`) run first, and `preventDefault()` in them cancels the widget's
own handling, as it cancels what a built-in control does in the DOM: `onPointerDown={e =>
e.preventDefault()}` keeps a Draggable from dragging. To cancel what a part inside the widget does,
such as an editor's `<input>`, use a capture-phase handler, which runs before the part's.
`preventDefault()` also cancels platform defaults, such as the browser's context menu, but not
scrolling by the wheel, since React's wheel listeners are passive. In the React Native head, a
widget's reaction to touches comes from React Native's responder or a Pressable, before the pointer
handlers run, so they cannot cancel it. Some widgets keep a semantic handler under the same name:
a Draggable's `onClick` takes no event and is called only for a press that did not drag, and
`MenuButton` has no `onClick`.

**Touch screens.** A finger cannot hover or right-click, so the heads make those events from
touches, with `pointerType` 'touch', which tells them from a mouse's or pen's:

- A long press (`longPressMs`, 500 ms, moving at most `tapSlop`, 10 layout pixels) is a context
  menu request in both heads: `onContextMenu` runs with `button` 2, and the press is not also a
  click. In the React Native head, if no handler calls `preventDefault()`, the pressed element
  and its ancestors get `onPointerOver` and `onPointerEnter` instead, and `onPointerOut` and
  `onPointerLeave` when the finger lifts.
- In the React Native head, an unhandled tap hovers until the next touch on any widget with handlers.
  A tap counts as handled if an element on its path has an `onClick` or `onClickCapture` handler,
  or a widget handles the tap itself, such as a CheckBox, an Expander's header or a list option.
  A custom widget's Pressable can count its taps as handled with `claimTap(onPress)` from `@loyc/hydral-native`.
- Browsers already send hover events (with `pointerType` 'touch') whenever a finger touches an
  element, so the HTML head adds only the context menu request, which Safari on iOS does not send
  (`longPress.ts`).

**What each head delivers.** A head that cannot deliver an event never calls its handler:

| Events | HTML head | React Native head |
|---|---|---|
| Pointer down, move, up, cancel; click | yes | yes, from touches |
| Hover (over, out, enter, leave) | yes (for a touch, while the finger is down) | after an unprevented long press or an unclicked tap; from a mouse or pen only with W3C pointer events (see The React Native head) |
| Context menu | yes (right click; long press) | from a long press |
| Wheel | yes | never |
| `button`, `buttons`, modifier keys | yes | 0, 1 and false for touches |
| Keys | yes | only on Android with the experimental flag `enableKeyEvents` |
| Touch events (all fingers) | yes | yes |
| Focus and blur | yes | yes |

## SVG drawings

`m.Svg` is a widget with the usual `className`, `class`, `style` and `id`. Inside the surface,
use the `s` registry and the same attributes you would write in React's inline SVG. For example,
this tank toggles between two levels when you tap the water or the empty space above it.

```tsx
import { linearGradient, m, s, useHeldState } from '@loyc/hydral/react';

const water = linearGradient('#0369a1', '#38bdf8', '#0369a1');

function Tank() {
    const level = useHeldState(30);
    const height = level.get();
    return (
        <m.Svg width={120} height={100} viewBox="0 0 120 100" aria-label={`Tank ${height}% full`}>
            <s.G onClick={() => level.set(100 - height)}>
                <s.Rect width={120} height={100} fill="#e2e8f0"/>
                <s.Rect y={100 - height} width={120} height={height} fill={water}/>
            </s.G>
        </m.Svg>
    );
}
```

The HTML head installs tag names directly, so React renders `<s.Rect/>` as `<rect/>` without a
component per shape. The Native head uses `react-native-svg`. Install `react-native-svg@^15.16.2`
in the app and rebuild the native app after linking it. Both heads install the drawing elements
with the rest of the head. Use explicit dimensions on the surface for consistent sizing.

The shared subset in `SvgElementProps` includes

- `G`, `Path`, `Circle`, `Ellipse`, `Rect`, `Line`, `Polygon`, `Polyline` and `Image`
- `Text`, `TSpan` and `TextPath` for labels
- `Defs`, `Symbol`, `Use`, `ClipPath`, `Mask` and `Pattern`
- `LinearGradient`, `RadialGradient` and `Stop`

### Colors from the style sheet

A shape or group can name itself as a part of the drawing (`part`, with `partStates` such as
`['pressed']`), which the style sheet then styles like a part of a widget: its `color` becomes
the element's `currentColor`. The HTML head gives it the class `h-<part>`, and the React Native
head looks the part up in the style engine. `StepperDrawing` paints its triangles this way, so
that themes can recolor them:

```tsx
<m.Svg style={{ '& face': { color: '#ffd700' }, '& up:pressed face': { color: '#ffa500' } }}>
    <s.G part="up" partStates={pressed ? ['pressed'] : undefined}>
        <s.Polygon part="face" points="0,0 30,0 0,30" fill="currentColor"/>
    </s.G>
</m.Svg>
```

### Gradients

Pass two or more colors to `linearGradient` (left to right) or `radialGradient` (center out).
Both space the colors evenly. Use the result as `fill` or `stroke`. Reusing the same value
shares one definition within a drawing. Each instance of the drawing gets its own IDs.

To keep the HTML tags lightweight, `m.Svg` looks for gradients in the JSX you pass it, including
arrays, fragments and nested groups. It can only see gradients passed as `fill` or `stroke`.
If a component creates a gradient or receives it through another prop, wrap the shapes it
returns in `SvgGradients` from `@loyc/hydral/react` so they get their own definitions.

```tsx
function Lamp() {
    return (
        <SvgGradients>
            <s.Circle r={10} fill={radialGradient('white', 'gold')}/>
        </SvgGradients>
    );
}
```

For custom directions, offsets or stop opacities, define a gradient in `s.Defs` and use
`fill="url(#water)"` for a paint with `id="water"`. Put stops directly inside gradients so
`react-native-svg` can read their props. Use `href="#wave"` to reuse a path with `id="wave"`.
Keep explicit IDs unique across the page, including repeated instances of a drawing.

### Clicks and taps

Shapes, groups and the surface take the pointer handlers of every widget (see Events). The
browser or `react-native-svg` decides which shape was hit; its handlers run first, then those of
enclosing groups and the surface, then those of enclosing widgets. A handler can also take no
arguments, as in the tank example.

`event.clientX` and `event.clientY` stay in layout pixels even when a `viewBox` or a transform
scales the drawing. To get a point in the viewBox, invert the drawing's screen matrix (see Point
queries).

### Point queries

Give `m.Svg` a ref to query the drawing after layout, even if the pointer is elsewhere.
Use coordinates in the root `viewBox`. For example, the center of this drawing is (50, 25),
regardless of the displayed width.

```tsx
import { m, s, type DrawingHandle } from '@loyc/hydral/react';
import { useRef } from 'react';

function Diagram() {
    const drawing = useRef<DrawingHandle>(null);
    return <>
        <m.Svg ref={drawing} width={400} height={200} viewBox="0 0 100 50">
            <s.Rect id="tank" width={100} height={50}/>
            <s.Circle id="pump" cx={50} cy={25} r={10} fill="blue"/>
        </m.Svg>
        <m.Button onClick={() => {
            const d = drawing.current!;
            console.log(d.hitTest(50, 25));    // { type: 'Circle', id: 'pump' }
            console.log(d.hitTestAll(50, 25)); // pump, then tank
            console.log(d.contains('tank', 50, 25)); // true, even under the pump
        }}>Inspect center</m.Button>
    </>;
}
```

`hitTest` returns undefined on a miss. `hitTestAll` returns an empty array. Both accept
`{ includeUnnamed: false }` as the third argument to skip testing shapes without IDs.
The queries follow the mounted drawing, including shapes rendered by custom components.

The queries test painted fills and strokes of circles, ellipses, rectangles, lines, paths,
polygons and polylines. They use the entire image rectangle for `s.Image`, including transparent
pixels, and the bounding rectangle of the whole label for `s.Text`, including gaps between
letters. Nested `s.TSpan` and `s.TextPath` contribute to the parent label's bounds and produce
one `Text` hit with the label's ID. The renderer must have measured the rectangle first.

Groups contribute transforms, inherited paint and clipping. Use
`pointerEvents="none"` to exclude a shape or group. Transparent paint still counts.
Use SVG attributes for geometry and paint, and simple geometric children for `s.ClipPath`.
Queries skip definitions and do not sample masks or pixel opacity. They also skip `s.Use`
because `react-native-svg` can ignore the instance's `x` and `y` offsets when testing a point.

The renderer determines edge precision. Native queries use experimental `react-native-svg`
methods, which can round coordinates or differ at stroke and clip boundaries. Native uses
the clip's bounding rectangle for text, so a curved clip can leave a hittable corner.
On Android, `react-native-svg` can also return the original bounds when the clip misses the
entire label or group.

### Pointer capture

Capture keeps sending a pointer's events to the element that captured it, even after the pointer
leaves its bounds, as in the DOM:

```tsx
<s.Circle r={10}
    onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
    onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
            dragTo(drawing.current!.getScreenCTM()!.inverse().transformPoint({ x: e.clientX, y: e.clientY }));
    }}
    onPointerUp={e => e.currentTarget.releasePointerCapture(e.pointerId)}
    onPointerCancel={() => cancelDrag()}/>
```

For touch dragging on the web, set `style={{ touchAction: 'none' }}` on `m.Svg` if the browser
should leave scrolling to the drawing. `tabIndex={0}` puts the surface in the tab order, so that it
gets key events, as a color wheel does.

#### API decisions

**P18. Should point queries include unnamed shapes?**

> hmm if skipping unnamed is faster, maybe an option for whether to include unnamed is in order, default true

**P19. Should pointer events work in both heads or only in HTML?**

> Use the HTML event names in both heads, adapting Native touch responders and documenting platform limits.

## Contracts

Props are defined by the type of data a widget edits, not by its looks, so that widgets for the
same type are interchangeable (see `contracts.ts`):

| Props | Widgets |
|---|---|
| `StringEditorProps<T>` (with `parse`, `stringify`; TextBox also takes a `unit` string and `isPassword`) | TextBox, TextArea |
| `NumberEditorProps<T>` (`min`, `max`, `step`, `displayRange`, `integer`, `unit`, `hideUnit`, `decimals`, `blank`) | NumberBox, Slider, Stepper |
| `BooleanEditorProps` | CheckBox, Switch |
| `ChoiceEditorProps<T>` (`list`, `getLabel`, `getKey`, `equals`) and `NoneOptionProps<T>` | RadioGroup, SegmentedControl, Select |
| `DateEditorProps<T>` (`blank`, `placeholder`, `keepBadText`, `showErrorEarly`) and `CodecProps` (`codec`); TimeBox and DateTimeBox also take `precision` and `step` | DateBox, TimeBox, DateTimeBox |
| `ColorEditorProps<T>` (`codec`, `noneValue`, `noneColor`; see "Colors") | ColorWheel, ColorBar, ColorChoice, ColorSelect |

Every editor's props include `EditorProps<T>` (`value: ReadOnlyHolder<T>`, `readOnly`, `disabled`,
`autoFocus`, `preview`, `label`, `tooltip`, the adornments `atStart` and `atEnd`, `labelPlacement`,
`tooltipMode`, `messages`) and `ElementProps` (`className`, `class`, `style`,
`id`, the events, and `ElementAccessibilityProps`). `className` and `class` add to the widget's
default classes; `class` exists for code written as HTML, and a head reads both with
`getClassNames`.

**Accessibility props.** Every widget takes `ElementAccessibilityProps`: React's `aria-*` props
(`AriaAttributes`), `role` and `title` (advisory text, such as a tooltip), which go on its root
(`pickAccessibilityProps` picks them). An editor's root is its frame (`m.FieldEditorFrame`), so they do not replace the
name that its label gives its control. GroupBox, Expander and Modal have a `title` of their own,
their heading, instead. Where a widget sets an attribute itself, such as a Menu's role `menu`,
its own value may win. The HTML head passes them all; the React Native head passes `role` and the
`aria-*` props that React Native supports (`aria-label`, `aria-labelledby`, `aria-hidden`,
`aria-busy`, `aria-checked`, `aria-disabled`, `aria-expanded`, `aria-selected`, `aria-live`,
`aria-modal` and `aria-valuemin`, `-max`, `-now` and `-text`), and ignores `title`.

**Head-specific props.** Each component's props type includes an empty interface inside
`ComponentExtras` (`ComponentExtras.TextBox`...). A head augments it with props whose names start
with the head's name, such as `htmlInput={{ autoComplete: 'off' }}`, so that other heads ignore them
and names cannot collide. A prop that other heads may support later can go without the prefix. The
augmentations are types only, so `import type { HtmlInputProps } from '@loyc/hydral-html'` enables
them without bundling the head. Head-neutral libraries should typecheck without any head installed,
to catch accidental use of these props.

## Behavior shared by all heads

- **Steppers:** a NumberBox with a `step` has an `m.StepperButtons` after its box: a
  roughly square rectangle (it stretches to the box's height) split diagonally into a + and a −
  triangle (`StepperDrawing`, drawn once in core), which step when pressed and faster and faster while held. Inside a NumberBox it is hidden from
  screen readers, since the box steps with arrow keys and, in React Native, the screen reader's
  `increment` and `decrement` actions. `e.Stepper` takes a NumberBox's props but shows only the
  buttons and the value (unless `hideValue`); its buttons are a focusable spin button.
- **Button colors:** a Button takes the colors of a color set: `color="success"`, say, or
  `primary`. The built-in sets are MUI's (primary, secondary, error, warning, info, success) and
  `default`; a theme recolors one with `--h-btn-<set>` (its face) and `--h-btn-<set>-text`, and
  adds one just by defining `--h-btn-<name>`. Buttons, steppers and scroll bar arrows look raised
  (`getRaisedStyle`): lit on the upper left and shaded on the lower right, by default with the face
  mixed with white and black (`--h-btn-<set>-light` and `-dark` override them). While pressed, it
  has 2px of shadow on the top and left (border plus inset box shadow) and 1px elsewhere, and its
  padding moves the content 1px down and right; its border widths never change, so neither does
  its size.
- **Read-only:** an editor is read-only if `ReadOnlyContext` (or its `readOnly` prop) says so,
  or if its holder has no `set`. Buttons are not affected.
- **Labels:** `LabelPlacementContext` (or `labelPlacement`) puts labels on the `left`, on `top`,
  in the frame's top `border`, or nowhere (`none`, which still names the control for screen
  readers). Each head chooses its default; the HTML head's is `left`. A CheckBox's or Switch's
  label goes there too, unless `labelAfter` puts it right after the box.
- **Text:** head-neutral code puts text in `m.Span` (or in props such as `label`), never in HTML
  elements such as `<span>` or `<b>`, which heads such as React Native's cannot render. Bare
  strings may appear among a container's children: heads that cannot render them there wrap them
  with `wrapBareText`. In React Native, a component that renders a bare string needs a text ancestor
  such as `m.Span`; containers cannot reach strings that child components render (the terminal head
  gives such a string a paragraph of its own). HTML elements break
  heads that cannot render HTML. `getNodeText` gets the text in a ReactNode, e.g.
  `FieldState.labelText`, which names the control where the head cannot refer to the label element
  (`aria-label`, `accessibilityLabel`).
  An `m.Span` with the class of an HTML text element (`b`, `strong`, `i`, `em`, `u`, `s`, `code`,
  `small` or `mark`) looks like that element, through rules (`spanTagSheet`) in every head's
  default style sheet: `<m.Span class="b">` is bold. The HTML head renders it as that element
  (`<b class="h-Span b">`; see `getSpanTag`).
- **Headings:** `<m.Heading level={2}>` is the heading of a section, as HTML's `<h2>`. Heads give
  it the class `h<level>`, which rules (`headingSheet`) in every head's default style sheet make
  bold, with the browser's font size and vertical margins for that level (`Heading.h2` in a
  theme restyles it). The HTML head renders `<h1>`...`<h6>`; the React Native head renders a
  `<Text role="heading">`, since React Native does not tell screen readers a heading's level.
- **HTML-like JSX** (optional): files compiled with `"jsxImportSource": "@loyc/hydral/jsx"` in
  tsconfig (or Babel), or with the comment `/** @jsxImportSource @loyc/hydral/jsx */` at the
  top, can write a few lowercase tags, which become widgets: `<span>` an `m.Span`; `<b>`,
  `<strong>`, `<i>`, `<em>`, `<u>`, `<s>`, `<code>`, `<small>` and `<mark>` an `m.Span` with the
  tag as its first class; `<div>` a `c.Div`, and `<p>` a `c.Div` with the class `p`
  (`blockTagSheet` gives it HTML's margins); `<h1>`...`<h6>` an `m.Heading`; `<br/>` a
  `"\n"` (a `<br>` in heads that render HTML); and `<table>` a `c.Grid` (taking `columns`),
  `<tr>` a `c.GridRow`, `<td>` and `<th>` `c.Div`s (`th` is bold; `colSpan={2}` becomes
  `gridColumn: 'span 2'`), while `<thead>`, `<tbody>` and `<tfoot>` only group rows. `<table>` sets
  `rowsOnly`, since its rows may come from components, and a `c.Div` made of a tag whose style has
  `display: 'flex'` gets `flexDirection: 'row'`, CSS's default. `<a>` becomes an
  `m.Link`, `<img>` an `m.Image` and `<progress>` an `m.ProgressBar`, taking their widgets' props
  (`href`, `newTab`; `src`, `alt`, `fit`; `value`, `max`). Besides these props, converted tags take
  only `ElementProps` (`class`,
  `style`, `onClick`, `aria-*`...), plus React's `key`; other props and tags are type errors,
  and `jsxDEV` warns if a converted tag has another prop. Other lowercase tags reach the head
  unchanged, so `c.Html`'s HTML children need `React.createElement` or a file without the
  feature. Only the JSX of those files changes: elements that libraries or `createElement` from
  `react` make still reach the head as they are. `@loyc/hydral/jsx/jsx-runtime` and
  `jsx-dev-runtime` wrap React's runtimes with `convertJsxTagsToWidgets(runtime)`, which an app
  can apply to another runtime, such as Emotion's, in a folder of its own that it names in
  `jsxImportSource` (see the function's comment). `@loyc/hydral/jsx` also exports
  `createElement`, which compiled JSX calls when a `key` follows a spread (`<b {...p} key="k"/>`),
  so it must be the import source rather than `@loyc/hydral`, which does not import React.
  In heads that do not render HTML,
  `initUi({ globallyReplaceElementCreation: replaceElementCreation })` goes further: it replaces React's `createElement`, `jsx`, `jsxs` and `jsxDEV` for the whole app, so
  that the same tags become widgets even where libraries create them (without checking props).
  Apps add tags, or change the props of those above, with `addTagConversions`, which changes the one
  `Map` of conversions that every wrapped runtime uses, so that an element still costs one lookup.
  `UiOptions.globallyReplaceElementCreation` lists its pitfalls, such as code that inspects
  `element.type` and code that copied React's functions before `initUi` ran.
- **Blocks:** a container with `display: 'block'` lays out its children as a CSS block does: they
  stack, each as wide as the container, and its flex container properties (`flexDirection`,
  `alignItems`, `gap`...) have no effect. Text and `m.Span`s among its children flow together
  as one paragraph, so `a <m.Span class="b">bold</m.Span> c` wraps as one line of text would.
- **Tooltips:** `tooltip` shows as an InfoTip after the widget, or as a plain `title` when
  `TooltipModeContext` (or `tooltipMode`) is `'title'` and the tooltip is a string. An InfoTip
  shows ⓘ (an "i" in React Native) unless given an `icon`, such as an error icon, which
  `iconLabel` names for screen readers. In the HTML head, its bubble shows while the icon or the
  bubble is hovered or has the focus, and stays 150 ms after the pointer leaves, so that the
  pointer can move into it to click a button there.
- **Text editing** (`useTextEditing`): valid text is stored immediately (with `preview`, when the
  box loses focus or gets Enter). Text that does not parse stays in the box with an error, and
  reverts when the box loses focus unless `keepBadText`. Escape reverts. An error thrown by the
  holder's `set` is shown like a parse error. While the box has focus, it keeps the typed text, so
  that reformatting does not move the caret. To detect external changes, compare stored values
  with `equals` (default `Object.is`). Formatting can hide a change, e.g. 1.21 and 1.23 both
  display as 1.2, and a getter may construct a fresh but equivalent object on every read.
- **Passwords:** a TextBox with `isPassword` hides its text (a dot per character), and with
  `isPassword={true}`, rather than `'alwaysHide'`, has an `m.Button` with the class `reveal` after
  its `atEnd` adornments, which shows and hides the text. `usePasswordReveal(p)` keeps that state
  and makes the button, whose face is an `m.Icon` of an eye (Material's "visibility", and
  "visibility_off" while the text shows) and whose name is "Show password" or "Hide password"; heads
  hide the text (HTML `type="password"`, React Native `secureTextEntry`) while its `isHidden` is
  true, and pass its `atEnd` to the Field. The HTML and MUI heads add
  `autoComplete="current-password"` (`htmlInput` can replace it, as with `new-password`) and turn
  off spell checking and capitalization; React Native's TextInput gets the same hints.
- **Previewing values:** an editor calls `preview(value, isBeingSet, p)`, if given, with each value
  that the user gives it, including values not confirmed yet; `isBeingSet` is true just before it
  calls `value.set`, as `setEditorValue` and `useEditorAction(p).set` do. With `preview`, an editor
  stores such values only when the user confirms them: a text box previews each keystroke that
  parses, and stores the value on blur or Enter (but not Enter in a TextArea); a Slider previews
  values while its thumb is dragged, and stores the last on release; a stepper button held down
  previews each step, and stores the last on release; a single-choice ListBox previews the row
  that the keyboard cursor moves to, and stores it on Enter, Space or a click; and an open Select
  previews the row of its cursor (`useSelectSearch`). Cancelling, with Escape in a text box or
  during a drag, or by closing a Select's list without choosing, previews the stored value. Other
  changes, such as a click on a CheckBox or a radio button, or a key that steps a number, call
  `preview(value, true, p)` and store the value at once. Without `preview`, editors store every
  value at once, and Escape during a drag restores the value that the drag started from. Heads
  forward a gesture's values to `TextEditing.preview`, then call `commit` or `revert`.
- **Numbers** (`useNumberEditing`): typed numbers are parsed in the user's locale, refusing
  ambiguous ones such as "1,5" in English; digits are grouped except while editing; a `Unit`
  converts between the holder's units and the units shown, and its suffix may be typed; arrow
  keys step the value (by one displayed unit unless `step` or `displayRange.step` is given), and
  so do up and down buttons that heads show when a step is given. The mouse wheel does not, so
  that scrolling a form cannot change it by accident.
- **Validation messages:** `IssuesContext` provides `ValidationIssues`, a map from holder `$name` to
  messages. Holders made by `holdProp` and `holdProps` set `$name` to their
  property (and `holdTree` sets dotted paths such as `'hydraulics.pumpSize'`);
  `holdProps(model, names, { prefix: 'hydraulics.' })` adds a prefix, and so does
  `<IssueScope prefix="hydraulics.">` for the editors inside it. An editor shows its own error
  if it has one, otherwise the most severe message, preferring its `shortMessage`.
- **Built-in phrases:** a widget passes each phrase of its own, such as "(None)", "No matches",
  "Please enter a number" or the screen-reader name "More information", in English to `t()` when
  it renders (never when its module loads), so that the translators installed at startup apply.
  A head that adds a phrase also adds its translations to `widgetTranslations`; a test checks
  that it has every phrase passed to `t()`. Each whole head's `setUp` passes `widgetTranslations` to
  `addDefaultTranslations`. See translation.md.
- **Reactivity:** heads wrap widgets in `reactive()`, which applies the installed
  `ReactivityAdapter` when the widget first renders. With `initUi({ reactivity:
  mobxReactivityAdapter })` or `setReactivityAdapter(mobxReactivityAdapter)`, a widget
  re-renders when a MobX observable it read changes.

## Writing a widget for a head

1. Declare its props type and a `ComponentExtras.<Name>` interface in `contracts.ts`, and its entry
   in the right registry interface in `registry.ts` (with its name in the `makeRegistry` call).
2. Wrap the component in `reactive()`. For an editor, call `useField(p, ownError)` and render
   `<m.FieldEditorFrame {...getFieldFrameProps(type, p, field)}>` around the control, with
   `getControlAttributes(p, field)` on the control.
   An editor whose control does not show its value as text, such as a Slider, passes that text to the
   frame as `shownValue`, which goes on the label's line if the label is above the control.
3. Call a holder's `set` as a method (`p.value.set(x)`), never detached, since holders such as
   `holdValue`'s rely on `this`. Store nothing unless `field.editable`.
4. Add the head-specific props to the head's `extras.ts`, and the widget to the head's `head.ts`.
5. If every head must behave that way, test it in one of the `test-kit/*Scenarios.tsx` that
   `describeSharedBehavior` runs. Test ARIA attributes and focus in the DOM in
   `test-kit/headConformance.tsx`, and the rest in the head's own tests.

## The HTML head

- **Classes:** a widget's root has `h-<Type>` (an editor's root is its Field: `h-Field
  h-TextBox`), and each part has `h-<part>`, e.g. `h-label`, `h-control`, `h-frame`,
  `h-adornment`, `h-message`, `h-input`. A root's `data-state` lists its states, such as
  `read-only`, `disabled`, `invalid`, `warning`, `checked`, `primary` and `label-left`.
- **Styles:** the head's look is a style sheet in the core's style language (`defaults.ts`),
  compiled to CSS in the layer `hydral-head` the first time a widget renders. `installTheme(
  sheet)` (from `@loyc/hydral/react`, delegating to `Head.installTheme`) adds a later layer. In a
  theme, `TextBox` means `.h-TextBox`, `label` means `.h-label`,
  and `:invalid` means `[data-state~="invalid"]` (see `compile.ts` for the full mapping).
- **A widget's own `style`:** flat CSS properties become an inline style (unless overridden by a
  nested rule targeting the node itself, such as `&:hover`); nested rules and `extends` are
  compiled once into a generated class (`h_<id>`) that is not in a layer, so it beats the sheets.
  `style={{ '& > control': { gap: 0 } }}` styles one widget's part.
- **Colors** come from CSS variables with fallbacks: `--h-text`, `--h-muted`, `--h-line`,
  `--h-field`, `--h-accent`, `--h-accent-text`, `--h-error`, `--h-warning`, `--h-background`
  (the color behind the widgets, which a label on a border shows when its frame is transparent,
  as when read-only), and `--h-label-width` sets the width of the label column (9em by default).
  Like any CSS variable,
  it is inherited, so setting it on a container, e.g. `<c.FlexCol style={{ '--h-label-width':
  '14em' }}>`, changes only the fields inside that container.
- **Progress bars, images and links:** `m.ProgressBar` is a `<div>` (role `progressbar`) holding
  the part `fill`, rather than a `<progress>`, whose look browsers style each their own way;
  `m.Image` is an `<img>`, whose `object-fit` is `fit`; `m.Link` is an `<a href>`, so that the
  browser's ways to open, copy and announce links work, with `target="_blank"` for `newTab`.
  `htmlDiv`, `htmlImg` and `htmlAnchor` pass attributes to them.
- **Apps must set** `* { box-sizing: border-box; }`.

## The React Native head

`@loyc/hydral-native` renders the widgets with React Native 0.82 or later (the New Architecture, whose
refs have `getBoundingClientRect()`). It has every widget of the registries, and `m.Span`.
`demo/` is a React Native app that shows them, from the packages' sources; `npm run android` in
the repository root starts an emulator if needed and runs it there.

- **Styles:** React Native has no CSS, so `StyleEngine` computes each node's style from the head's
  style sheet (`defaults.ts`, in the same style language as the HTML head's) and the app's themes
  (`installTheme(sheet)`). `toViewStyle` and `toTextStyle` turn the result into React Native
  styles, leaving out values that equal React Native's defaults. Text styles do not inherit
  outside `<Text>` in React Native, so the engine does the inheriting: every node knows its
  ancestors, through a context across widgets and through `StyledPart.part()` within a widget.
  A widget computes its root's style when its type, classes, states, `style` or parent change,
  and a part's style once per combination of its owner's style and its states.
- **Selectors:** types and parts as in the HTML head, but an editor's root counts as both `Field`
  and its own type, and a Field's label and control are in a part `line`, so `'& control'` works
  in both heads while `'& > control'` works only in the HTML head. States that the browser tracks
  are the head's job: `focus` (while a TextInput has focus) and `pressed` (while a Pressable is
  pressed); there is no `hover`.
- **Text:** containers wrap bare text among their children in a `<Text>` with their text style
  (`wrapBareText`); a block (`display: 'block'`) wraps each run of text, `m.Span`s and `<Text>`s
  in one `<Text>`, since text flows only inside a `<Text>` in React Native. Floats and margin
  collapsing are not supported. `whiteSpace: 'nowrap'` becomes `numberOfLines={1}` (with
  `ellipsizeMode="tail"` if `textOverflow` is `ellipsis`, else `clip`), through `StyledPart.lines`,
  since React Native has no such styles. These props affect only the outermost `<Text>`: apply
  the styles to that text's widget or, for a block's paragraph, to the block container. Nested Spans
  cannot truncate independently of their paragraph. A control is named for screen readers by
  `aria-label={field.labelText}`, since iOS cannot refer to a label element. A hidden label
  (`labelPlacement="none"`) is not rendered.
- **Touch:** controls are at least 44 pixels tall, and so is a NumberBox's stepper, square like the
  HTML head's, so that a layout made with the HTML head has room for it.
- **Hardware keys:** the keyboard handling of Menu, Tabs and the like uses `onKeyDown`, which React
  Native 0.89 sends on Android only if the app turns on the experimental feature flag
  `enableKeyEvents`, and even then Android's focus navigation also handles the arrow keys. A
  ComboBox reads keys from its TextInput's `onKeyPress`, which on Android gets only the soft
  keyboard's keys, so a hardware keyboard's arrows do not move its cursor.
- **Widget events** (`events.tsx`): pointer events come from React Native's touch events, which
  bubble from the touched View and have capture-phase handlers, as DOM events do; every View gets
  them by default, unlike the responder, which only one View holds. Each touch records the roots
  with handlers that its touchstart passes through, and the head emulates clicks, long presses and
  hover along that path. A drawing's surface finds the touched shape by `event.target` and
  dispatches to it and its groups first. Pointer capture claims the touch from other responders
  and from native scroll views. An app can turn on React Native's own W3C pointer
  events, which also report a mouse's or pen's hover and buttons: on Android, set
  `ReactFeatureFlags.dispatchPointerEvents = true` (`com.facebook.react.config`) in
  `MainApplication.onCreate()` before React Native loads; on iOS, call
  `RCTSetDispatchW3CPointerEvents(YES)` (untested); then call `setW3CPointerEvents(true)` from
  `@loyc/hydral-native` before rendering. Long presses of touches are still emulated, and SVG shapes
  get no enter and leave events in that mode.
- **Popup** is a transparent `Modal` (React Native's way to draw above everything else) with a
  backdrop that closes it when pressed; Android's back button closes it too. It measures its
  anchor when it opens and when the window changes size, and places itself with `placePopup`
  from the core, as the HTML head does.
- **Progress bars, images and links:** `m.ProgressBar` is a View (role `progressbar`) holding a
  View, the part `fill`. `m.Image` is an `Image` whose `resizeMode` comes from `fit` (`fill` is
  `stretch`, `none` is `center`); React Native cannot know a picture's size before downloading it,
  so give it a `width` and `height` in its `style`. `m.Link` is a Text (role `link`) that calls
  `Linking.openURL(href)` unless an `onClick` handler calls `preventDefault()`. Touch clicks reach
  the link's and its ancestors' handlers; activations without a touch (such as a screen reader's)
  run only the link's `onClick`, as a Button's do. `newTab` does nothing. A password box's
  TextInput has `secureTextEntry` while its text is hidden.
- **Head-specific props** start with `native`: `nativeTextInput`, `nativePressable`, `nativeView`,
  `nativeText` and `nativeImage`.
- **Tests** run in jsdom with `react-native-web` standing in for React Native (see
  vitest.config.ts); it logs an error for text outside a `<Text>`, as React Native throws one.
  `npm run check-load` skips this head, since node cannot load React Native.
- **Choices:** RadioGroup, SegmentedControl, ToggleButtons and CheckBoxGroup show each option as a
  Pressable (part `option`, at least 44 pixels tall) with the role `radio`, `checkbox` or `button`
  and the states `checked` and `pressed`. React Native has no `aria-pressed`, so a pressed button of
  ToggleButtons has `aria-selected`. There are no arrow keys between options.
- **Position states:** React Native cannot track `:first-child`, `:last-child` and `:only-child`,
  so the head gives these states itself: to the options of the choice editors, and to the widgets
  among a ButtonBar's children through `givePositionStates(parent, children)`, which wraps each
  child in a context that `useWidgetStyle` reads. So a ButtonBar rounds only its outer corners with
  the HTML head's selectors (`'& > Button:first-child'`). Elements in fragments count as children,
  but a component that renders several widgets counts as one.
- **GroupBox** has no `<legend>`, so its title is positioned absolutely over the top border, with
  a background that hides the border behind it: set `--h-background` (white by default) to the
  color behind the GroupBox. Expander's arrow is the character `›`, which turns while open.
- **Menus, modals and tabs:** `Modal` is a transparent React Native `Modal` whose part `backdrop`
  dims the screen and centers the dialog; Android's back button closes it, as Escape does in the HTML
  head. Menu items are at least 44 pixels tall, and pressing a command with a submenu opens the
  submenu beside it (there is no hover). On touch screens, a long press asks for a context menu, so
  `ContextMenu` opens its menu where the user presses its children long; its root is a Pressable
  around them, which, unlike the HTML head's `display: contents` element, takes part in layout.
  `TabStrip` scrolls sideways; a closable tab has a close button (a 44-pixel touch target), which
  screen readers offer as the tab's action "Close". `MenuButton`'s root counts as a `MenuButton`
  besides a `Button`. With a hardware keyboard, menus and tabs take the same keys as in the HTML head.
- **ListBox** is a ScrollView (part `list`, with the role `list`, since React Native has no
  `listbox` role, and a `maxHeight` of 16em) of Pressables with the role `option` (parts `option`,
  with the states `selected`, `cursor` and `pressed`), at least 44 pixels tall, and parts `gap`. It
  virtualizes as the HTML head's does, through the core's `useRowPlan`, measuring the visible part
  with `onScroll` and `onLayout`. A touch screen has no Ctrl or Shift key, so pressing a row of a
  multiple-choice ListBox toggles it (`selMode` defaults to `'invertCtrl'`), and a long press chooses
  the rows from the row pressed last to the row pressed, as Shift+click does. Lists do not handle
  keys. `nativeScrollView` passes props to the ScrollView.
- **Select** lists its rows in an `e.ListBox` (so that long lists are virtualized) in a `c.Popup`
  whose style `extends: ['DropDown']`, so that `DropDown` in a style sheet means the drop-downs in
  both heads. In the search box of a searchable Select, the keyboard's Enter key chooses the row of
  the cursor: the first match.
- **ComboBox** is a TextBox (`extends: ['TextBox']` in the style sheet) whose TextInput has the
  role `combobox`, with an arrow button (part `arrow`, named "Show suggestions"). It lists its
  suggestions in an `e.ListBox` under the text box (the Field's part `below`, from the native-only
  prop `ComponentExtras.FieldEditorFrame.nativeBelow`), not in a popup: a popup is a Modal, which takes the focus and
  the soft keyboard from the TextInput on Android, so typing stopped after the first letter.
  `nativeTextInput` passes props to the TextInput.
- **Touch and layout:** Draggable, SplitPane, Scroller, HScrollBar, VScrollBar and Slider follow
  touches with React Native's responder system and measure with `onLayout`. A drag follows the
  touch that started it; JavaScript parents cannot take the touch over, but a native ScrollView
  can (Android's does when the finger moves along its axis), which cancels the drag and restores
  the values. A Draggable with `keyStep` is an adjustable control (role `slider`) whose screen
  reader actions `increment` and `decrement` act as the right and left arrow keys (down and up
  with only a `yValue`); a scroll bar's actions scroll by a page, and a Slider's step the value.
  `nativeView` passes props to a Draggable's View.
- **SplitPane:** the panes are parts `pane` with the class of their side (`'& pane.right'`), and
  they are parts of the SplitPane even with `noContainer`. The separator (`Draggable.separator`)
  is 24px thick but overlaps the panes so that it takes 1px of space, and draws a part `line`.
- **Scroller** is a vertical ScrollView (part `viewport`) holding a horizontal one, whose content
  (part `content`) is at least as big as the viewport. Text in it does not wrap at the viewport's
  width, since the horizontal ScrollView lets the content be as wide as it likes, unless
  `direction` is `'vertical'`, which makes the content exactly as wide as the viewport and turns
  off the horizontal ScrollView's scrolling. It hides the ScrollViews' scroll indicators when
  `scrollBars` is `'none'` or `'stumpy'`. While an `m.HScrollBar` or `m.VScrollBar` is present,
  scrolling renders the Scroller and its scroll bars again, but never its children.
  `nativeScrollView` passes props to the vertical ScrollView. It ignores `scrollPadding`, having
  no code that scrolls a node into view. An adornment's content runs along its
  edge (a row on the top or bottom edge), so that a scroll bar (`flexShrink: 1`) shrinks to the
  room left there. Scroll bars are 20px thick. Their tracks and
  thumbs respond only to touches on themselves, so that they never take touches meant for the
  content beside them; their arrows, which are small, also respond to touches up to 4px outside
  them (`hitSlop`). Sticky components, planned for later,
  will need `Animated`, since React Native has no `position: sticky`.
- **Slider:** a part `input` (44px tall, the adjustable control) holds a `track` with a `fill` up
  to the value, and a `thumb`. A touch on the input moves the thumb there, and dragging moves it
  on, in whole `step`s from `min` (`getSliderValue`).

## The MUI head

`@loyc/hydral-html-mui` renders the widgets with Material UI 9 (`@mui/material` and Emotion). Its
`htmlMuiHead` is like `htmlHead`, with the widgets that MUI has replaced: the editors, `m.FieldEditorFrame`,
`m.Button`, `c.ButtonBar` (a `ButtonGroup`), `c.Popup` (a `Paper`), `c.Modal` (a `Dialog`), `m.Menu`
(a `MenuList` of `MenuItem`s), `m.TabStrip` (MUI's `Tabs`), `c.GroupBox` (an outlined `Paper`
fieldset), `c.Expander` (an `Accordion`), `m.ProgressBar` (a determinate `LinearProgress`, whose
ARIA values are `value` and `max` rather than a percentage) and `m.Link` (MUI's `Link`). The rest
come from the HTML head: containers, `m.Span`, `m.Svg`, `m.Icon`, `m.Image`, steppers, InfoTips, separators, SplitPane, Scroller, scroll bars, Draggable, and widgets
that only arrange others through the registries, such as `c.Tabs`, `m.MenuButton` and `m.ContextMenu`.
To keep the HTML head's replaced controls out of bundles, `htmlMuiHead` is built from
`htmlStructureHead` (the HTML head's widgets that are not controls) and a few controls named one by
one, not from `htmlHead`, which is `htmlStructureHead` plus `htmlControlsHead`.
Its widgets behave as the HTML head's do, through hooks that the HTML head exports for heads built
on it (`usePopup`, `useOverlay`, `useMenuItems`, `useListBox`, `useComboBox`, `useDropDownSelect`,
`SelectList`), so it passes the same conformance tests. Its `Tabs` and `MenuList` move the focus
themselves, with MUI's arrow keys, Home and End. `MenuList` also matches several letters typed
quickly to a label's start; the core's keys add the rest (Delete closing a tab, submenus, Enter,
Escape).

```tsx
import { initUi } from '@loyc/hydral/react';
import { HtmlHeadColors, htmlMuiHead } from '@loyc/hydral-html-mui';
import { createTheme, ThemeProvider } from '@mui/material/styles';

initUi({ heads: htmlMuiHead });
<ThemeProvider theme={createTheme({ palette: { mode: 'dark' } })}>
    <HtmlHeadColors/>  {/* the HTML head's --h-* colors from the theme, for the widgets it lends */}
    <App/>
</ThemeProvider>
```

- **Styles:** MUI's theme styles the MUI components. A widget's root has the class `h-Mui<Type>`
  (`h-MuiField h-MuiTextBox`), not `h-<Type>`, so that the HTML head's style sheet leaves it alone,
  while themes (`installTheme`), the default styles of libraries (`addDefaultStyles`) and nested
  rules in `style` can still style it as `MuiTextBox` (but themes and default styles cannot change
  the properties that MUI's CSS sets, since they are in cascade layers and MUI's CSS is not); `className`, `class`, `data-state` and flat `style` properties work as in the HTML
  head. Parts carry MUI's classes, and some also `h-<part>` (`h-frame`, `h-label`, `h-message`,
  `h-option`, `h-list`...). Controls are MUI's `small` size.
- **Labels:** the default placement is `border`, MUI's look: a text editor's `InputLabel` floats in
  the outline of its `OutlinedInput`, whose notch is as wide as the label's text (drawn by CSS, so the
  text is not on the page twice). Other editors' labels go above them, except that a CheckBox's or
  Switch's goes after it (in a `FormControlLabel`). `left` puts `FormLabel`s in a column, as wide as
  `--h-label-width` (9em by default), and `top` above.
- **Text editors** (TextBox, TextArea, NumberBox, Select, ComboBox) are `OutlinedInput`s (or, if the MUI
  theme's `components.MuiTextField.defaultProps.variant` is `filled` or `standard`, `FilledInput`s or `Input`s) whose
  adornments (`atStart`, `atEnd`, units, a NumberBox's stepper, a ComboBox's arrow) are
  `InputAdornment`s. MUI 9 has no `NumberField`, so NumberBox parses as the other heads do
  (`useNumberEditing`). A Select is a `NativeSelect` unless it is searchable or `htmlNative={false}`;
  then it is a picker (role `combobox`) whose drop-down holds the HTML head's `SelectList`.
- **Buttons:** a `primary` button is contained, others outlined. A color set is a palette color of
  the MUI theme, including any the theme adds; `default` and unknown sets are `inherit`.
- **Escape:** MUI's Dialog keeps Escape from reaching the document, where the HTML head's overlays
  listen, so the Modal passes Escape to `closeLastOverlay()` unless a widget used it.
- **Head-specific props** start with `mui` (`muiInput`, `muiSlider`, `muiCheckbox`, `muiSwitch`,
  `muiButton`, `muiDialog`, `muiTabs`, `muiLinearProgress`, `muiLink`) and go to the MUI component.
  A password box's button looks like an `IconButton`. The HTML head's props that
  name an element, such as `htmlInput`, work where the MUI component renders that element.
- **Tests** set react-transition-group's `config.disabled`, since MUI's transitions leave timers
  running after their components unmount. The Modal unmounts its Dialog when it closes, so the
  Dialog fades in but not out.
- **Demo:** `npm run demo`, then the button "MUI" beside the title.

## The terminal head

`@loyc/hydral-tui` renders the widgets in a text terminal, from Node.js 22.12 or later, also over SSH
(docs/design/tui-head.md has the design). `renderTui` takes any pair of streams, so one process can serve
many terminals, each a `TuiSession` with its own size, focus and overlays:

```tsx
import { initUi } from '@loyc/hydral/react';
import { renderTui, tuiHead } from '@loyc/hydral-tui';

initUi({ heads: tuiHead });
const app = await renderTui(<App/>, { input: process.stdin, output: process.stdout });
await app.exited; // after app.exit(), or Ctrl+C when nothing handles it
```

- **Host layer:** the head is its own React renderer (react-reconciler 0.34 and Yoga) with host
  components `Box`, `Text` and `TextInput`, which play the roles of React Native's. Bare text in a
  container goes in a `Text`, as in the React Native head.
- **Cells:** style sheets stay in pixels; one cell is 10px wide and 20px tall. Before Yoga lays
  out the tree in cells, a quantizer rounds each run of margins, borders, paddings and gaps between
  two rows (or columns) of content as a whole, giving visible borders a cell first; two borders with
  only a margin between them may share a cell, where the painter joins their box-drawing
  characters (`└` over `┌` makes `├`). Padding with a background under 0.75 cell becomes a half
  block (`▄▀▐▌`). Event coordinates, `getBoundingClientRect()` and scroll positions are in pixels.
- **Styles:** `StyleEngine` computes each node's style, through the core's `makeEngineStyler`, as
  in the React Native head; the engine depends on the terminal's size and on whether its background
  is dark (asked with OSC 11), which picks one of two palettes. Normal text is not at full
  brightness, so that bold text and headings (`--h-bright`) stand out; h1 to h3 have lines instead
  of bigger letters (`═` above and below, `━` and `─` below). Outlines are drawn as borders are, in
  the cells around a box, which they take from other edges by thickness, `zIndex`, pixels and paint
  order (tui-head.md S4.2); the `tight` line style (CSS's `solid` elsewhere) draws eighth blocks
  that hug the box, which frame every Button: dim, and brighter than its face when focused.
- **Forms:** with labels on the left, a field takes one row; on top, three (label, control and a
  blank row); in the border, two, and adjacent frames join into one grid. Every control in a form is
  as wide as the widest, as in the HTML head.
- **Selectors:** as in the React Native head (an editor's root counts as both `Field` and its own
  type), with the states `focus`, `hover` and `pressed`, and `part-focus` on a Field while a
  focusable part other than its control (a unit picker, a password's eye) has the focus.
- **Keys:** Tab and Shift+Tab follow `tabIndex` order (a modal keeps the focus inside); F1, Ctrl+H
  or Alt+H toggle hover on the focused element, so a Field shows its tooltip or InfoTip; Shift+F10
  or the Menu key ask for its context menu; F12 turns mouse reporting off, so that the terminal can
  select text; Ctrl+C copies what is selected, or else exits unless a handler prevents it; Escape
  closes the last overlay. The `keys` option of `renderTui` changes these. A text box takes Ctrl+H
  as Backspace.
- **Selecting the screen's text:** as in a terminal, a drag from text that takes no presses or
  clicks selects cells in reading order (with Alt, a rectangle), a double click a word and a triple
  click a row, in reverse video; Ctrl+C copies it (OSC 52) and says "Copied. Press Ctrl+C again to
  quit" for 2 seconds. Where the terminal ignores OSC 52 (GNOME Terminal and other VTE-based ones,
  and PuTTY, identified at startup), copying shows the text on the whole screen with the mouse off,
  for the terminal's own selection (`copyAid`). See tui-head.md, S6.5.
- **Mouse:** clicks, drags with pointer capture, the wheel and, where the terminal reports moves
  (mode 1003), real hover (`pointerType` 'mouse'). Elsewhere, hover is emulated as in the React
  Native head: a long press asks for a context menu and, if nothing prevents it, hovers; a click
  that nothing handles hovers until the next click. Emulated and keyboard hover have `pointerType`
  '' and `pointerId` -1.
- **Pointer mode:** F8 lets the keyboard drive a pointer (a cell in reverse video) to reach what Tab
  cannot: arrows jump to the nearest *stop* that way (a focusable element, a widget with the app's
  pointer handlers, or one with pointer behavior that keys cannot do, such as a Draggable without
  `keyStep`; `pointerTarget` overrides), Enter and Space click, Shift+F10, the Menu key and
  Shift+Enter (where the terminal tells it apart from Enter) right-click,
  Alt+arrows drag, `-`, `=`, `[` and `]` turn the wheel, and what the pointer rests on hovers.
  F1 lists the keys; Esc or F8 leaves.
  The `pointerMode` option of `renderTui` changes the keys and adds more (`onKey` with a
  `PointerControl`). Its events have `pointerType` '' and `pointerId` -1.
- **Text editing:** `TextInput` keeps the caret and selection, handles the editing keys and the
  mouse, copies with OSC 52 (which works over SSH) and takes bracketed pastes. Where the app sets
  the text, the caret goes to its end.
- **Overlays and lists:** popups, menus and modals are `Box`es with `layer="popup"` or `"modal"`,
  painted over the page; a modal darkens the page and keeps the focus and clicks inside. A Modal's
  title sits in its top border. A submenu opens beside its item, one row higher, so that their
  borders join. For Shift+F10, `m.ContextMenu` opens its menu under the focused node. TabPanels
  scroll their panel in a `c.Scroller` when it is taller than their room. A ListBox shows one row
  per option and at most 10 rows. An open popup follows its field when the page scrolls (see
  "Drop-downs of fields").
- **Layout widgets:** `c.Scroller` offsets its content by whole cells (scroll positions are
  multiples of 10px and 20px), scrolls by 3 rows a wheel notch, and with the keys that the focused
  widget leaves alone (the outermost Scroller, when nothing has the focus). A terminal has no scroll
  bars of its own, so `scrollBars="platform"` draws
  the head's `m.VScrollBar` and `m.HScrollBar` (one cell thick, with arrows and a thumb drawn in
  eighths of a cell) while the content overflows. SplitPane's separator is a one-cell line that
  drags by whole cells; GroupBox puts its title in its top border; Expander's header is a
  focusable `▸`/`▾`; `m.Separator` is a `─` row in a column and a `│` column in a row. `m.Svg`
  draws nothing yet, so the head has its own `e.ColorBar`, a row of colored cells (part `input`)
  whose thumb (part `thumb`) is `│`, or `◆` while it has the focus, and its own `e.ColorWheel`,
  ColorBars of hue and saturation (see "Colors"). Escape cancels a drag only while the dragged widget has the focus.
- **Passwords, progress bars, images and links:** a password box shows `•` for each character
  (`TextInput`'s `secureTextEntry`), which Ctrl+Left and Ctrl+Right treat as one word and Ctrl+C
  does not copy, and its reveal button's face is the terminal text of its icon (see "Icons").
  `m.ProgressBar` is a row of the part `fill`: full blocks, then one of `▏▎▍▌▋▊▉` for the eighths of
  a cell left. `m.Image` shows `[alt]`, cut off at the size of its box. `m.Link` is
  underlined text that takes the focus, and is a hyperlink (OSC 8, through the host prop `href` and
  `Cell.link`), which terminals that support it open on a click (Ctrl+click in some) while mouse
  reporting is off (F12); the head itself cannot open URLs, since it may run on another machine, so
  a click or Enter only runs `onClick`.
- **Icons:** `m.Icon` is a Text of the icon's `terminalEmoji` where the terminal shows emoji, and of
  its `terminalText` elsewhere. `TuiOptions.emoji` says whether it does; by default, it does in
  terminals known by their environment variables to show emoji in color, two cells wide (Windows
  Terminal's `WT_SESSION`; `TERM_PROGRAM` iTerm.app, vscode, WezTerm or ghostty; kitty's
  `TERM=xterm-kitty`), and not with `onFrame`. `renderForTest` turns it off.
- **Hosts without a terminal**, such as a web page: `onFrame` takes each frame as a `CellBuffer`
  (with the caret) instead of an output stream, `dispatchInput` takes keys and mouse events that
  the host decoded itself, and `onClipboard` takes copied text. Nothing then reads Node's
  `process`, so the head also runs in a browser.
- **Inline mode** (`inline: true`) draws below the shell prompt in as many rows as the app needs,
  instead of on the alternate screen, and leaves the last frame there on exit. The app grows no
  taller than the screen; a `c.Scroller` with `sizing="fit"` scrolls what does not fit.
- **Head-specific props** start with `tui`: `tuiInput` (a TextInput's props), `tuiBox`, `tuiText`,
  `tuiOpen` (an InfoTip's bubble stays open) and `tuiIcon` (`false` hides an InfoTip's icon).
- **Tests** render into an in-memory terminal with `renderForTest` and compare its screen as text,
  without jsdom; `@xterm/headless` checks that the escape sequences produce the same screen. The
  shared scenarios (`describeSharedBehavior`) run against this head too, but the DOM-based
  `describeHeadConformance` cannot.
- **Demo:** `npm run demo:tui` shows the demo page of every head (`DemoPage`) in the current terminal,
  after an introduction to the keys; `-- --inline` runs it below the prompt.

## Progress bars, images and links

| Props | Widgets (all in `m`) |
|---|---|
| `ProgressBarProps`: `value`, `max` (1 by default) | ProgressBar |
| `ImageProps`: `src`, `alt`, `fit` (`ImageFit`: `contain`, `cover`, `fill` (the default) or `none`, as CSS `object-fit`) | Image |
| `LinkProps`: `href`, `children`, `newTab` | Link |

- **ProgressBar** is determinate, like HTML's `<progress>` with a `value`: its fill is `value / max`
  of its width, with `value` clamped to [0, `max`]. Screen readers see a `progressbar` with
  `aria-valuenow`, `-min` (0) and `-max` (`getProgress`); name it with `aria-label`.
- **Image** shows a picture from a URL, named for screen readers by `alt`. Give it a size in its
  `style`, which React Native needs; the terminal head shows `alt` instead.
- **Link** opens `href` when clicked, unless an `onClick` handler calls `preventDefault()`, and in
  a new tab with `newTab` where the head has tabs. Its content flows in a paragraph, as an
  `m.Span`'s does.

## Icons

`m.Icon` draws an `IconData` (`IconProps`: `icon`, and `size`, a number of layout pixels or a CSS
length) in the color of the text around it. `@loyc/hydral-icons` has the 1000 most popular of
Google's Material icons, one module per icon, and `@loyc/hydral-icons-more` the 3233 others, with
the same module names; `@loyc/hydral` depends on neither.

```tsx
import CheckCircle from '@loyc/hydral-icons/CheckCircle';

<m.Button aria-label="Done"><m.Icon icon={CheckCircle}/></m.Button>
<m.Icon icon={CheckCircle} aria-label="Done" size={32}/>
```

- **IconData** (in `contracts.ts`, since `m.Icon` draws it; the icon packages declare copies of it,
  since David finds that better than a dependency): `layers`, paths filled with the nonzero rule, bottom first, each in the color
  of the text unless its `color` (`IconColor`) is `'faint'`, the secondary layer of a two-tone
  icon, or a CSS color; `viewBox` (`'0 0 24 24'` when omitted); `terminalText`, at most two cells
  wide; and `terminalEmoji`, for some icons.
- **Graphical heads** (HTML, MUI, React Native and HTML 3D) install core's `Icon`: an `m.Svg` with
  the class `icon` and an `s.Path` per layer, `fill="currentColor"`; a faint layer is the part
  `faint`. `iconSheet`, in those heads' default style sheets, makes an icon 1.25em square (about a
  line of text; `size` overrides it, through the widget's `style`) and gives the part `faint` the
  opacity `var(--h-icon-faint, 0.3)`, so a theme can set `--h-icon-faint` on any container
  (`Svg.icon` in a theme restyles icons). The React Native head applies a part's `opacity` to its
  shape for this.
- **The terminal head** shows `terminalEmoji` where the terminal shows emoji (`TuiOptions.emoji`)
  and `terminalText` otherwise, ignoring `size`.
- **Accessibility:** an icon is hidden from screen readers (`aria-hidden`) unless it has an
  `aria-label`, which makes it an image (role `img`, in heads that pass roles) of that name
  (`getIconAccessibility`). Name the button around an icon, rather than the icon.
- **Core's own icons:** the widgets of `@loyc/hydral` draw a few Material icons, whose data
  `@loyc/hydral/src/react/contracts/icons.ts` copies (the icon packages' generator writes it): the
  eye of a password box's reveal button (`visibility`, `visibility_off`), the picker buttons of DateBox
  (`calendar_today`), TimeBox (`schedule`) and ColorSelect (`arrow_drop_down`).

## Dates and times

| Props | Widgets (all in `e`) | Module |
|---|---|---|
| `DateBoxProps<T = Date>` | DateBox | `@loyc/hydral/react/dateBox` |
| `TimeBoxProps<T = number>` | TimeBox | `@loyc/hydral/react/timeBox` |
| `DateTimeBoxProps<T = Date>` | DateTimeBox | `@loyc/hydral/react/dateTimeBox` |

These are plain widgets (see "Registries"): import their modules, or `@loyc/hydral/react/plain`.

- **Values:** a DateBox holds a date as a `Date` at midnight UTC, or as a "YYYY-MM-DD" string, and
  writes back the type that it read (`dateCodec`), or a `Date` if the holder held neither. A
  TimeBox holds a time of day in milliseconds since midnight (2:30 PM is 52,200,000). A
  DateTimeBox holds an instant, a `Date`, shown in local time. Other types need a `codec`
  (`Codec<T, V>`: `decode(value)`, undefined for a blank value, and `encode(value, oldValue)`),
  which `CodecProps` requires unless the box converts T itself. Blank text stores `blank` if given
  (such as `blank={undefined}` for a `Holder<Date | undefined>`), and is an error otherwise.
- **Text:** each is an `e.TextBox` whose text follows the user's language (`getLanguage`), in the
  locale's numeric format with the Gregorian calendar and Latin digits: 12/21/2026 and 2:30 PM in
  American English, 21.12.2026 and 14:30 in German. Times have 12 or 24 hours as in the locale, and
  seconds with `precision="second"`. Typed text is read leniently (`parseDateInput`,
  `parseTimeInput` and `parseDateTimeInput` in `@loyc/hydral`): ISO dates (2026-12-21); numbers in
  the locale's order with any separators, without a year (this year) or with two digits (the year
  within 50 years of now); times such as "14:30", "2:30pm", "2:30 p", "1430", "14.30" and the
  locale's AM and PM ("午後2:30"); and in a DateTimeBox, a date and then a time after a space, a
  comma or a "T".
- **Pickers:** after `atEnd`, buttons (`m.Button`s with the classes `reveal`, which gives them the
  look of a password box's reveal button, and `picker`) open popups under them. The buttons are not
  focusable: the text box keeps the focus and drives the popup (see "Drop-downs of fields"). A
  DateBox's calendar button (Material's `calendar_today` icon, or ArrowDown) opens a calendar of a
  month: buttons for the previous and next months around the month's name, the weekdays' initials
  from the locale's first day of the week (`getFirstDayOfWeek`), and a button for each day, in rows
  of `c.FlexRow`s. Today is bold. The cursor, a `primary` day
  named by the text box's `aria-activedescendant`, starts on the chosen day; arrow keys move it a
  day or a week, and PageUp and PageDown a month; Enter or a click chooses a day. A TimeBox's clock
  button (`schedule`) opens an `e.ListBox` of the times every `step` minutes (30 by default),
  starting at the time nearest the value. A DateTimeBox has both buttons: its calendar keeps the
  time of day, and its list of times keeps the date (today's, if the box is blank). ArrowDown opens
  its calendar, where Enter stores a day and opens the list of times, so that the keyboard reaches
  both.
- **Previews:** with `preview`, moving the cursor of a calendar or a list of times calls
  `preview(value, false, p)`; choosing calls `preview(value, true, p)` and stores the value; and
  closing the popup without choosing (with Escape or a press outside it) previews the stored value.

**Pitfalls.** On a day when daylight saving time starts or ends, `datetime - midnight` is the time
elapsed since midnight, not the time of day: at 3:00 PM on the day when clocks spring forward, it
is 14 hours. Conversely, midnight plus a time of day is not always the instant when clocks show
that time. Convert with the functions of `@loyc/hydral` that use local fields, not with arithmetic:
`getTimeOfDay(instant)`, `getLocalDate(instant)` and `combineDateAndTime(date, timeOfDay)`.

## Colors

| Props | Widgets (all in `e`) | Module |
|---|---|---|
| `PresetColorsProps<T>`: `ChoiceEditorProps<T>` and `columns` | PresetColors | `@loyc/hydral/react/presetColors` |
| `ColorWheelProps<T>`: `ColorEditorProps<T>` | ColorWheel | `@loyc/hydral/react/colorWheel` |
| `ColorBarProps<T>`: `ColorEditorProps<T>` and `channel` (`ColorChannel`) | ColorBar | `@loyc/hydral/react/colorBar` |
| `ColorChoiceProps<T>`: `ColorEditorProps<T>`, `NoneOptionProps<T>`, `presets`, `allowTransparent` | ColorChoice | `@loyc/hydral/react/colorChoice` |
| `ColorSelectProps<T>`: the same | ColorSelect | `@loyc/hydral/react/colorSelect` |

These are plain widgets (see "Registries"). T is `string`, `number`, null or undefined
(`HeldColor`).

- **Values:** a color is a CSS # code (#rgb, #rgba, #rrggbb or #rrggbbaa) or a number 0xTTRRGGBB
  whose top byte is *transparency*, not alpha (0 is opaque), so that `0xFF0000` is opaque red; #
  codes have alpha in their last byte, which `parseColorCode` and `formatColorCode` convert. The
  editors write back the type that the holder held (`colorCodec`): "#rrggbb" (or "#rrggbbaa" if
  transparent) for a string, a number for a number, and a string for a holder that held neither,
  such as one at its `noneValue`. A `codec` (`Codec<T, number>`) changes that, e.g. to keep numbers
  in a `Holder<number | undefined>`. Other strings, such as "red", work as presets without a codec
  when the holder does not hold a number: choosing one stores it as it is, and the sample shows
  it, but the wheel and bars cannot show where it is. Otherwise those presets are omitted.
  `convertColorToHsla` and `convertHslaToColor` convert to and from HSL (`Hsla`).
- **ColorWheel** is a disc of hue (red at the top, then clockwise) and saturation (from its center
  out) at the color's lightness; **ColorBar** is a bar of one `channel`: `hue`, `saturation`,
  `lightness` or `opacity`. Both are `m.Svg` drawings with the role `slider`. As with a Slider,
  pressing and dragging previews colors and releasing stores the last (see "Previewing values"),
  and Escape cancels; arrow keys change the hue by 5 degrees, or another channel by 5 percent (a
  wheel's ArrowUp and ArrowDown change the saturation), one press at a time; a bar's Home and End
  go to its ends. They keep the color in HSL while editing it, so that dragging the lightness to
  black and back keeps the hue. `useColorEditing` and `useColorBar` hold this behavior, for heads
  that draw these widgets themselves.
- **PresetColors** is a grid of buttons (`columns`, 6 by default), one per option, whose faces have
  the option's color. `getLabel` names each button and gives its tooltip (by default its #
  code). Arrow keys choose colors, as in other choice editors.
- **ColorChoice** is a column of a CheckBox for the none option (see below), a ColorWheel, a
  lightness bar, an opacity bar if `allowTransparent`, a PresetColors for each group of `presets`
  (by default one group, `ColorBlindPresets`, colors that people with color blindness can tell
  apart), and a text box for the # code (`ColorTextBox`), which refuses transparent codes without
  `allowTransparent`. All of them edit the same holder.
- **ColorSelect** is a `ColorTextBox` after a sample of the color, with a button (`arrow_drop_down`) that opens a
  ColorChoice in a popup. The text box keeps the focus (see "Drop-downs of fields"): ArrowDown
  opens the popup, whose preset colors the arrow keys then choose among, a row at a time up and
  down, as they are shown (6 to a row, each group starting a row), and PageUp and PageDown choose
  the first and last; Enter and Escape close it.
- **"Default color":** with `noneLabel` or `noneValue` (`NoneOptionProps<T>`, as in a Select), a
  ColorChoice has a CheckBox labeled `noneLabel` ("Default color" by default), checked while the
  value is `noneValue`. Checking it stores `noneValue`, and unchecking it stores the color shown:
  `noneColor`, which every color editor shows while the value is `noneValue`. Blank text in the text
  box also stores `noneValue`.
- **Recent colors:** apps keep their own groups, such as recently used colors, and track the colors
  chosen with `preview`, whose `isBeingSet` is true only for a color that is about to be stored, not
  for one that a drag merely passes:

  ```tsx
  const recent = useHeldState<string[]>([]);
  <e.ColorSelect label="Fill" value={fill} presets={[ColorBlindPresets, recent.get()]}
                 preview={(color, isBeingSet) => {
                     if (isBeingSet)
                         recent.set([color, ...recent.get().filter(old => !isSameColor(old, color))].slice(0, 6));
                 }}/>
  ```

  With `preview`, the other parts of a ColorChoice show the stored color during a drag. The holder's
  `set` can track colors instead, but then a drag stores every color it passes.
- **The terminal head** cannot draw an `m.Svg`, so its ColorBar is a row of colored cells and its
  ColorWheel is a ColorBar of hue above one of saturation; presets, the text box and the CheckBox
  work as elsewhere.

## Popups, menus, dialogs and tabs

| Registry | Widgets |
|---|---|
| `c` | `Popup`, `Modal`, `Tabs`, `TabPanels`, `ButtonBar` |
| `m` | `Menu`, `MenuButton`, `ContextMenu`, `TabStrip` |
| none (head-neutral, in the core) | `MessageBox`, `MessageBoxProvider` |

- **Popup** shows its `children` while `open` (a `Holder<boolean>`) holds true, beside an
  `anchor`: a point or rectangle in window coordinates (`{ x, y }`, a DOMRect), an element, or a
  ref to one. It sets `open` to false when the user presses Escape or presses the mouse outside
  it and its anchor element. Escape closes only the popup or modal opened last, and not if a
  widget inside used the key (as a TextBox does to revert its text). Content is mounted only
  while open, and focus returns to where it was when it closes. An `m.Button`'s `ref` receives its
  element, a `Measurable`, so that head-neutral code can anchor a popup to the button.
- **Menu** shows `items`: commands (`{ label, icon, shortcut, checked, disabled, submenu, run }`)
  and `'-'` for separators. Choosing a command closes every menu, toggles `checked` if that
  holder has `set`, and calls `run`. The keys follow the WAI-ARIA menu pattern; see
  `getMenuKeyAction` in `navigation.ts`. The heads share the rest of a menu's behavior, such as
  submenus, through `useMenu` in `menus.ts`. A `MenuButton` opens a menu under itself; a
  `ContextMenu` around other widgets opens one at the pointer. To open a menu at a point from
  code, render `<m.Menu open={...} anchor={{ x, y }} items={...}/>`.
- **Modal** has a `title`, content and `buttons` (`ModalButton`: a button's props plus `label`).
  Clicking a button calls its `onClick` and then closes the modal, unless `onClick` returns
  false. `closeOnBackdropClick` closes it on a click outside it.
- **MessageBox / MessageBoxProvider**: wrap an app in `<MessageBoxProvider>` and call
  `const show = useMessageBox()` to get its `MessageBoxFunc`, or render `<MessageBox show={ref}/>`
  directly with a `MessageBoxRef`. `show(msg, timeout)` shows content or a component, or a
  `MessageBoxContent` (`{ title, detail, buttons }`). `showQuestion(show, title, detail, buttons,
  defaultButton)` returns the clicked button's `value` (or index), typed as the union of the values
  when every button has one; `defaultButton` is an index or a `value`. `showYesNoQuestion`,
  `showYesNoCancelQuestion` and `showOkCancelQuestion` call it and return `'yes'`, `'no'`, `'ok'` or `'cancel'`;
  all accept either a `MessageBoxFunc` or a `MessageBoxRef`, and return undefined when the user
  closes the box with Escape.
- **Tabs** (whose `atStart` and `atEnd` go beside the tabs, outside the `tablist`) is a `TabStrip` and
  the `TabPanels` of the same `tabs` (`{ id, label, icon, content,
  closable, panelId }`) and `selected` id. Use the two apart to put the strip elsewhere, giving
  both the same `idPrefix`, or give each tab the `panelId` of a panel that the app shows itself.
  `keepMounted` keeps unselected panels mounted (but hidden), for content such as terminals and
  iframes that would lose their state. A closable tab calls `onClose(id)`,
  from its × or the Delete key; the app removes the tab (or returns false to keep
  it), and `closeTab` selects its neighbor if it was selected.
- **ButtonBar** joins its children, such as `m.Button`s and `m.MenuButton`s, into one bar.

### Drop-downs of fields

Every editor whose popup opens under it (Select, searchable Select, ComboBox, DateBox, TimeBox,
DateTimeBox, ColorSelect) handles keys and the focus the same way, in every head with a keyboard,
through the core's `useFieldPopup(dropDown, isEditable, hasPopup)` (`fieldPopups.ts`), which
`useSelectPopup`, `useComboBoxList` and the pickers' `usePickerPopup` call:

1. No separate focusable button: the arrow or picker button is not a tab stop, and a press on it
   leaves the focus where it is (`ButtonProps.focusable={false}`), though a click still opens and
   closes the popup.
2. ArrowDown (or Alt+ArrowDown) opens the popup, and the focus stays in the field. A Select also
   opens with Enter, Space and ArrowUp, and a searchable Select with a typed character, which
   starts the search; while it is open, typed characters and Backspace edit the search, still with
   the focus on the field (the search box shows the text, and takes the focus only if clicked).
3. While the popup is open, the field passes it the keys that move its highlight: a list gets
   ArrowUp, ArrowDown, PageUp and PageDown, which stop at its ends rather than scroll the page
   (`getPopupListTarget`); a calendar and the preset colors get all four arrows, PageUp and PageDown.
   Every other key, including Home, End and typing, goes to the field. The content registers its
   key handler with `usePopupContent(popup, onKey, activeId)`, and `activeId` becomes the field's
   `aria-activedescendant`; `FieldPopup.controlAria` also gives the control the role `combobox`,
   `aria-haspopup` and `aria-expanded` (a plain text box takes it as `TextBoxOwnProps.controlAria`).
   A calendar's days and the list's rows are not tab stops.
4. Enter picks the highlighted item and closes the popup; Escape (or Alt+ArrowUp) closes it,
   leaving the focus in the field; Tab and Shift+Tab close it and move on; and it closes when the
   focus leaves both the field and the popup (`FieldPopup.frameEvents` on the field's frame), but
   not when a click moves the focus into the popup (`popupEvents` on the `c.Popup` tell keys
   pressed in there apart, which the popup's own widgets handle).

Menus are not field popups: a MenuButton moves the focus into its menu, as the WAI-ARIA menu
pattern says.

The user asked for this (2026-12-21):

> ColorSelect UI has separate focusable down-arrow; instead I'd like pressing down arrow to open it,
> no separate focusable

> Dropdowns other than select have a separate focusable element for the dropdown. Instead I
> propose no second focusable, instead pressing down should open the dropdown as it does for
> Select already.

So item 1 and item 2 hold for every field's popup.

> After opening a dropdown one can press Tab/Shift+Tab to move focus outside the dropdown; input
> goes outside the dropdown while it remains open which could be problematic, so the dropdown
> should close on losing focus — unless it never had focus; for the date/time/color widgets ― and
> this extends to all dropdowns in all heads wherein arrow keys make sense for selecting things in
> dropdowns ― user should be able to choose an item with arrow keys while the focus stays on the
> upper textbox part, and still close the dropdown with Esc. The Date dropdown, for example,
> appears to have 30 buttons for 30 days of the month and it's no good to make users tab through
> them one by one.

So items 3 and 4. A popup opened by a click while the field did not have the focus stays open
until Escape or a press outside it. Arrow keys conflict in a two-dimensional popup, whose
ArrowLeft and ArrowRight a text box would use to move its caret:

> I'm fine with alternative where popup gets all four arrows and PgUp/PgDown while other keys
> including Home/End still go to textbox.

So the calendar and the preset colors take all four arrows and PageUp and PageDown, and Home and
End move the caret. For the terminal head, see docs/design/tui-head.md, S10 (D7).

In the HTML head, Popup uses the Popover API (`popover="manual"`), so popups appear above
everything, modals included; without it (as in jsdom), a popup is a `position: fixed` element.
Modal is a `<dialog>` shown with `showModal()`, or merely opened where that is missing. Both
render their content only after the element is shown, since `autoFocus` fails in a hidden
element.

## Layout widgets

The plainest containers are `c.FlexRow` and `c.FlexCol` (a flexbox row or column with a `gap`)
and `c.Div`, whose children flow as in an HTML `<div>` (`display: block`): text and `m.Span`s run
together in paragraphs, which wrap, and other widgets stack. Like every widget, they take the
widget events, so they serve where HTML code would put handlers on a `<div>`.

The other layout widgets' contracts are in `react/contracts/layoutContracts.ts`. Their
head-neutral behavior is in `react/logic/dragging.ts` (`useDragging`), `splitting.ts`
(`useSplitPane`) and `scrolling.ts` (`useScrollBar`, `ScrollerContext`). Their geometry is in
`geometry/overlapSplit.ts` (`computeOverlapSplit`), `adornments.ts` (`layOutAdornments`) and
`scrollBars.ts` (`computeScrollThumb`).

| Registry | Widgets |
|---|---|
| `c` | `Grid`, `GridRow`, `SplitPane`, `Scroller`, `GroupBox` (a titled frame), `Expander` (a header that hides its children) |
| `m` | `Draggable`, `HScrollBar`, `VScrollBar`, `Separator` |

- **Grid** lays out its children in columns, as a CSS grid does, and stands in for HTML's
  `<table>`. Its `columns` prop (or `style.gridTemplateColumns`, which style sheets can set too)
  lists the columns, such as `'120px 1fr auto'`: lengths, `Nfr`, `auto`, `minmax(min, max)` and
  `repeat(count, columns)`. Each child is a cell in the next free columns of the current row; a
  cell spans several with `style={{ gridColumn: 'span 2' }}` (in its own style, as the React
  Native head reads it there), and rows can't be spanned. A `c.GridRow` child takes a row of its
  own, and its children are its cells, so its style covers the whole row: a background (which
  fills the gaps between cells, unlike a CSS grid's cells), borders, `alignItems`, events. Its
  padding and borders inset its first and last cells. Style the cells with a nested rule such as
  `'& > *': { padding: 4 }`. Without columns, a grid has as many `auto` columns as its widest
  GridRow occupies (counting spans), or one column if it has no GridRows. A child that is a
  component other than `c.GridRow` is a cell, unless `rowsOnly` says that components render
  GridRows, which cannot be counted, so that the grid needs `columns`. Unlike in CSS, `1fr`
  means `minmax(0, 1fr)`, so that one long word cannot make the grid wider than its container.
  Columns are sized as in a browser (see `computeGridColumns`): `auto` columns fit their content
  when there is room, narrow ones keep their content's width when there is not, and they share
  any leftover after sizing `fr` columns.
  Outside HTML, an `auto` minimum is 0; in HTML it can be the content's minimum width, so an
  unbreakable word can make an `auto` column overflow instead of shrink.
  The HTML head renders a CSS grid, whose GridRows are subgrids spanning it (`display: grid;
  grid-column: 1 / -1; grid-template-columns: subgrid`). The React Native and terminal heads, which
  share the core's `useGridLayout`, lay out each
  row as a flex row of cells as wide as their columns. To size `auto` columns, it renders their cells without a
  width, reads their widths in a layout effect, and renders again, before the frame is painted;
  it does that whenever the Grid renders, but not when a cell renders by itself, after which its
  column keeps its width. They read a cell's span from the cell's own `style` prop (or `colSpan`, which
  table libraries give their cell components), draw each cell over those after it, so that a pinned
  column can cover the others, and
  narrow a span wider than the grid to the grid's width (HTML adds columns). Values set
  through variables are not rewritten for HTML, so write `minmax(0, 1fr)` in a variable.
- **Draggable** changes `xValue`/`yValue` by the distance dragged times `xPerPixel`/`yPerPixel`.
  `hasMovedEnough` delays the drag (releasing before then calls `onClick`), Escape cancels a drag
  and restores the values, and with `keyStep` it is focusable and arrow keys move it.
- **SplitPane**: with one side's settings (`left: { size, minSize, otherMinSize, clampSize }`), that
  pane has a size and the other takes the rest. With both `left` and `right` (or `top` and
  `bottom`), each pane has a preferred size: when both fit, the pane that had focus when the
  separator was last moved keeps its preferred size and the other takes the space left over, so
  switching focus does not move the separator; when they do not fit, the panes overlap and the
  pane clicked or focused last is drawn on top, while the other gets the state `covered`, and
  as much of it as its `minSize` (up to a third of the container) stays visible; a
  `focused` holder (0 or 1) lets the caller choose or follow that pane.
  `otherMinSize` is the minimum size of the opposite pane (the right/bottom pane when set on
  `left`/`top`, or the left/top pane when set on `right`/`bottom`).
  The separator is the registered `m.Draggable`; `inSeparator` passes it props, and arrow keys
  move it 10px by default.
- **Scroller** scrolls its children; `sizing="fill"` (the default) takes all the space it can,
  and `sizing="fit"` is as big as its content until space runs out. `scrollX` and `scrollY` hold
  the scroll position. `direction="vertical"` (or `"horizontal"`) scrolls one way only, and makes
  the content as wide (or tall) as the visible area, so that text wraps at its width in every head;
  the root then has the state `vertical` (or `horizontal`). `adornments` are widgets drawn over
  the edges of the visible area, such as a title bar or a stumpy `m.HScrollBar`; each edge gets
  extra scroll room as thick as its thickest adornment, so that a 25px title bar lets the user scroll 25px further up.
  The Scroller's style may set `scrollPadding` (CSS's `scroll-padding`, a property of the scroll
  container): the room that scrolling something into view keeps between it and the edges of the
  visible area (in the terminal head, beyond the adornments'; see "Scroll padding" below). The scroll
  bars show the enclosing Scroller's position (through `ScrollerContext`) unless given a `value`.
  The platform's scroll bars stay unless `scrollBars` is `'none'`, or `'stumpy'`, which is short
  for `'none'` plus an `m.VScrollBar` at `right-bottom` and then an `m.HScrollBar` at
  `bottom-right` after the other adornments (so the vertical one keeps the corner). A scroll bar
  has an arrow at each end and a track between them. The track is as long as
  `computeScrollBarLength` says: its base thumb size is 5% of the visible size, clamped to 16–40
  device-independent pixels. The bar is no longer than the room left along its edge; when it
  shrinks to fit, the track shrinks and its thumb shrinks in proportion, even below 16px, while
  the arrows keep their size. Each adornment is limited to that room. Pressing an arrow scrolls
  40px (`scrollByLines`), and repeats faster and faster while it is held (`useRepeatWhileHeld`:
  max(1, round((t / 500 ms)²)) steps in t ms, so 4 after 1 s and 100 after 5 s), as NumberBox's
  split stepper does. The arrows are squares as thick as the bar, raised like buttons (see
  "Button colors") with rounded outer corners, holding a triangle (`getTriangleStyle` in
  `@loyc/hydral/css`); screen readers do not see them.

**How adornments stack** (decided without the user; see `layOutAdornments`). A place names an edge,
then the end of that edge where its stack starts: `top-left`, `top-center`, `top-right`,
`right-top`, `right-center`, `right-bottom`, and so on. Adornments with the same place stack along
the edge, in the order given, `gap` pixels apart (4 by default): two `top-right` adornments sit
side by side, the first in the corner, and two `right-top` adornments sit above each other. A
`center` stack is centered on its edge. Two stacks that start at the same corner (`bottom-right`
and `right-bottom`) would overlap, so the one listed first keeps the corner and the other starts
`gap` pixels past its thickness. Stacks at different ends of an edge may overlap if they are too
long. Adornments shrink to fit a small Scroller, and they cannot opt out of reserving scroll room.

**Scroll padding.** The user asked:

> I think there should be a setting for how many additional lines to bring on the screen when
> scrolling to focus something, or bringing into view more broadly

The setting is CSS's own `scrollPadding` (and `scrollPaddingTop`... `scrollPaddingLeft`) in the
Scroller's style, as on a browser's scroll container; it is `auto` (0) by default, and apps set it
per Scroller or in their own sheet. In the HTML and MUI heads the viewport, which the browser
scrolls, inherits it from the root (`scrollPadding: 'inherit'`), so the browser keeps it when the
focus or `scrollIntoView` scrolls. The terminal head keeps it wherever it scrolls something into
view (S4.6 of tui-head.md), and its sheet sets `'40px 20px'` (2 rows above and below, 2 columns at
the sides). The React Native head ignores it: it has no code that scrolls a node into view.

**In the HTML head**, the panes of a SplitPane have the parts `pane` and `left`/`right`/`top`/
`bottom`. They also have the class `h-split-pane`, which supplies their layout styles even with
`noContainer`. The root has the states `horizontal` or `vertical`, and `overlapping`. Its separator
has the classes `h-Draggable h-separator` and the states of a Draggable (`horizontal` or
`vertical`, and `dragging`), so it is styled even with `noContainer`. A Scroller's root holds the
parts `viewport` (which scrolls, with the root's `scrollPadding`; `htmlViewport` gives it
attributes and a `ref`) and `adornment`; the viewport holds `content`, whose padding is the scroll
room. The Scroller measures with
`ResizeObserver` where it exists and after every render, and forwards the mouse wheel from its
adornments to the viewport. Its root has the state `hidden-scrollbars` while it hides the
browser's scroll bars (on both axes, since CSS cannot hide one). Scroll bars are 20px thick; their
parts are `start-arrow`, `track` (holding the thumb) and `end-arrow`, and each arrow holds a
`glyph`. The track's length is the CSS variable `--h-scrollbar-length`, which a theme can set.

## Lists, searchable selects, combo boxes and multiple choices

| Props | Widgets (all in `e`) |
|---|---|
| `ListBoxProps<T>`: `ChoiceEditorProps<T>`, `ListBoxChoice<T>`, `placeholder`, `rowHeight`, `virtualize`, `cursor`, `focusable`, `onPick` | ListBox |
| `MultiChoiceEditorProps<T>` | ToggleButtons, CheckBoxGroup |
| `ComboBoxProps<T>`: `StringEditorProps<T>` and `ChoiceEditorProps<T>` | ComboBox |
| `SelectProps<T>`: `ChoiceEditorProps<T>`, `searchable`, and `NoneOptionProps<T>` | Select |

- **Multiple choices** are held in an array, `ReadOnlyHolder<readonly T[], T[]>`, not a `Set`: models
  and JSON usually store lists as arrays, and the two type arguments accept holders of both `T[]`
  and `readonly T[]` (a `Holder<string[]>` is not a `ReadOnlyHolder<readonly string[]>`, because `set`
  would get a read-only array). Editors store the chosen options in the order of `list`,
  followed by any values that are not options, which they keep. They build a `Set` of the value
  once per render, so membership tests stay cheap.
- **What a ListBox chooses** (`ListBoxChoice<T>`): `value` holds one option, `selection` an array of
  them, and without either, the list only shows its options, though `onPick` still reports clicks and
  Enter. `selMode` (`SelectionMode`: `'single' | 'multi' | 'invertCtrl' | 'none'`) controls selection
  behavior: `'single'` (default with `value`) chooses one option, `'multi'` (default with `selection`
  outside React Native) chooses several with Ctrl/Shift, `'invertCtrl'` (default with `selection` in
  React Native) toggles rows on plain clicks, and `'none'` (default without a holder) leaves
  selection unchanged and calls `onPick` only. An `e.Choice` can be a ListBox, as it has a `value`.
  With a `value`, `noneLabel` or `noneValue` adds a "(None)" row, which is number -1 everywhere, so that
  options keep their indexes: heads draw it before the row plan's slots (`ListEditLogic.hasNone`), and
  `useRowPlan` allows for its height. A cursor below the first row is on no row (`hasCursor`).
- **ListBox** (`useListEditing`): in a single-choice list, the arrow keys, PageUp, PageDown, Home
  and End move the keyboard cursor and choose its row (or with `preview`, preview it). With
  several, a click or a cursor move chooses one row only; Ctrl+click (⌘ on a Mac) and Space
  toggle a row (`selMode="invertCtrl"` makes a plain click toggle); Shift extends the choice from the
  last row chosen otherwise; Ctrl with arrow keys moves the cursor alone; Ctrl+A chooses all.
  `onPick` reports a row chosen by a click, Enter, or (in a single-choice list) Space. A `cursor`
  holder and `focusable={false}` let another widget, with the focus, move the cursor, as a
  ComboBox does. Helpers that do not care about the value's type take `UntypedEditorProps`.
- **Virtualization:** a ListBox with more than 100 options (or `virtualize`) renders only the rows
  near its visible part, plus the row of the cursor, with gaps for the others. The core's
  `planRows(layout, top, bottom, margin, pinned)` chooses the rows; a `RowLayout` says where rows
  are. `ListRowLayout` keeps row heights in a `SumTree` (a Fenwick tree), estimated at `rowHeight`
  until measured, so finding the row at a position takes O(log n) time. `useRowPlan` keeps a
  list's layout and plan between renders; the head measures the visible part on every scroll of
  the list or anything around it, and the heights of the rows it renders. Rows that scroll away
  become gaps again, with their measured heights.
- **Trees:** `RowTreeNode` is a `RowLayout` for the rows of a tree list, which is not built yet.
  Each node keeps a `SumTree` of the number of rows that each child shows and another of their
  heights, so finding a row by position or index, expanding or collapsing a node, and changing a
  row's height take O(d log(b + 1)) time for depth d and up to b children per node, whatever the
  number of rows; nothing flattens the tree. A tree list would give `planRows` its root node.
- **Select** is searchable when it has more than 20 options, or with `searchable`. Its rows
  (`getSelectRows`) are the "(None)" option if `noneLabel` or `noneValue` is not undefined, the
  options matching the search, best first, and the stored value if it is not among the options.
  To add the "(None)" option, `NoneOptionProps<T>` (`noneLabel` and `noneValue`) requires
  `noneValue` unless T includes undefined, so the option cannot store undefined in a `Holder<string>`; T is
  inferred from `value` and `list`, never from `noneValue` (it is a `NoInfer<T>`). TypeScript
  accepts `noneValue={undefined}` as a missing `noneValue`; without `noneLabel`, neither adds the
  option. Search
  ranking (`scoreMatch`, `findMatches`, adapted from Barreleye's FilterAlgorithm) puts options
  that start with the text first, then those with a word that starts with it, then those that
  contain it, then those that contain each of its words in order. `useSelectSearch` keeps the
  search text and the cursor of an open Select.
- **ComboBox:** typing stores text as a TextBox does and lists the options matching it
  (`stringify` gives an option's text); ArrowDown lists every option. While the list is open,
  arrow keys move through it, Enter or a click stores a suggestion, and Escape closes the list;
  then Escape reverts unsaved text, as in a TextBox. `useComboBoxList` implements this, apart from
  the text editing (see "Drop-downs of fields").

In the HTML head:

- **ListBox** is an element with the role `listbox` and the part `list`, which scrolls (its
  `max-height` is 16em) and has the focus (`aria-activedescendant` names the cursor's row). Its
  rows are parts `option`, with the states `selected` and `cursor`, and parts `gap`.
  `htmlList` passes attributes to the list.
- **Select** is a native `<select>` unless it is searchable or `htmlNative={false}`; then it is a
  `DropDownSelect`: a button (parts `input` and `picker`) that opens a `c.Popup` with the class
  `h-DropDown` holding an `e.TextBox` (the search box) and an `e.ListBox`, neither of them a tab
  stop: the button keeps the focus (see "Drop-downs of fields"). The popup's height is capped to
  the room below the field, or above it if there is more room there; its ListBox shrinks to fit
  and scrolls.
  `htmlNative` makes even a searchable Select native.
- **ComboBox** is a TextBox (`extends: ['TextBox']` in the style sheet) whose `<input>` has the
  role `combobox`, with an arrow button (part `arrow`) and an `h-DropDown` popup.
- **ToggleButtons** looks like a SegmentedControl and **CheckBoxGroup** like a RadioGroup (by
  `extends` in the style sheet); their options are parts `option` with the state `checked`.
