# Design decisions

## 2026-12-16: the workspace layout, and `holders` starting over as `@loyc/hydral`

The repo became an npm workspace so that one repository can hold the renderer-neutral core and
the "heads" that render widgets with it (`@loyc/hydral-html`, later `@loyc/hydral-mui`).

> **D1.** Where do the packages go?
>
> "I don't mean to call the repo that: not D:\@holders but D:\holders\@holders"
>
> **P4.** A private workspace-root package.json, with the core and each head in a folder named
> after its package?
>
> "P4: yes, except I'm inclined to do a "full reset" in order to reset the version number to
> 1.0.0: retire the holders package (5.0.1 after bug fixes) and replace it with a reformed copy
> in @loyc/hydra"
>
> **D4.** Ship ES modules only, or ES modules and CommonJS?
>
> "both ESM and CommonJS"
>
> **D5.** Drop the minified `.min.js` files and uglify-js?
>
> "yes, beyond a couple of modules it's horrible to have min.js and js files beside the ts files"

As a result:

- `holders` 5.0.1 (git tag `v5.0.1`) is the last release of `holders`. `@loyc/hydral` starts at
  1.0.0.
- Each package's folder is named after the package: `@loyc/hydral`, `@loyc/hydral-html`.
- `scripts/build-package.mjs` compiles each package twice, into `dist/esm` and `dist/cjs`; nothing
  is written next to the sources.
- D6 (decided without asking; revisit if wrong): `basic-forms.tsx` and its demo went to
  `@loyc/hydral-html` rather than `@loyc/hydral`, because the core is meant to be renderer-neutral.
  `@loyc/hydral-html` starts at 0.1.0 because its contents will be replaced.
- `@loyc/hydral-html` uses React's automatic JSX runtime, which requires React 16.14 or later.
- The build uses TypeScript 5.9 with `moduleResolution: node10` for CommonJS output, because
  TypeScript 5.9 rejects bundler resolution with CommonJS output. TypeScript 7.0 is out, but it
  has removed node10 and accepts bundler instead (tested with 7.0.2), so upgrading means changing
  one flag in `scripts/build-package.mjs`.

## 2026-12-17: widget contracts, registries and the HTML head

These settled the design in widgets.md. Questions are condensed; answers are quoted.

> **D7.** Build the milestones (M1 core and form controls, M2 popups and dialogs, M3 layout, M4
> lists) for both heads in turn, or all for one head first?
>
> "Better to do M1..M4 all for one head, I think, rather than say interleaving between html and
> mui work. Do html first."
>
> **D8.** Replace basic-forms.tsx, or keep it as a legacy module?
>
> "replace entirely, but use for inspiration/ideas/guidance"
>
> **D9.** Should the HTML head compile style objects to CSS (P5), or ship a plain CSS file (P6)?
>
> "OK do P5: compile even in HTML"
>
> **D10.** Put the core's React code in its main entry, or in a subpath?
>
> "yes have a peer dependency. I didn't even realize separating out the react code was an
> option―it would be a good idea though, insofar as it doesn't bloat up code size."
>
> **D11.** Build the MUI head's NumberBox on MUI's `NumberField` or on `TextField`?
>
> "build on MUI `TextField` if needed for consistent behavior across heads (otherwise
> NumberField is better)"
>
> **D12.** Does each head choose its own default label placement?
>
> "each head chooses its own default label placement"
>
> **D13.** Include a MobX reactivity adapter now?
>
> "yes include it"
>
> **D14.** Names of the flat and the nested style types?
>
> "I still prefer `StyleProps`/`StyleProperties`"
>
> **D15.** Registry names?
>
> "yes `e`, `c`, `m`"
>
> **P8.** Separate contexts for read-only, tooltip mode and label placement, instead of one
> options context?
>
> "Re UIOptions: I'm skeptical. Often one just wants to make things readonly in a region, or just
> change the tooltip mode in one place." Then: "P8: yes"
>
> **P11.** How do editors find their validation messages?
>
> "perhaps it's best if Holder<T> has only get, set and name; user can use IssueScope where
> applicable and `name: prefix + propName` where not applicable (via optional argument to
> holdProps) ― here I'm inclined to keep the old `prefix` rather than `outerName`"
>
> **P14.** How are head-specific props named?
>
> "`htmlInput: { autoComplete }` is more compact for end-user and probably more performant so I
> think I prefer that. I think that the `html`/`head` prefix (or suffix?) should be the default
> naming scheme but if it is anticipated that other heads might support it then removing the
> prefix could be justified... one more thing: user should be able to get extra props using
> `import type` so bundling is unaffected."
>
> **Q4.** Should a user's `className` add to or replace the default class?
>
> "Add is OK"

Also settled in the same discussion:

- Validation messages have the fields of Barreleye's TS `Message` (`message`, `severity`,
  `shortMessage`, `context`).
- `TextEditorProps` became `StringEditorProps`, because a "text editor" might be a fancier
  widget; the adornment props are `atStart` and `atEnd`.
- `decimals` on a `Unit` means what Barreleye's `roundToDisplay` means, including fractional
  values.
- Decided without asking (revisit if wrong): push buttons of which one is pressed are a
  `SegmentedControl`, distinct from `RadioGroup`; `@loyc/hydral/react` and the heads require
  React 18 or later, for `useId`.

## 2026-12-16: lists, searchable selects, combo boxes and multiple choices (M4)

Decided without asking (revisit if wrong):

- Multiple choices are held in arrays, not sets; see widgets.md for why.
- ListBox is one widget for single and multiple choices, with `multiple` choosing between two
  props types, rather than two widgets.
- Virtualization plans rows from the scroll position (`planRows`) instead of datatable-tree's
  IntersectionObserver, which kept every row it had shown; the cursor's row is always rendered,
  so the keyboard never loses it.
- `RowTreeNode` is in the core now, to show (with tests) that the list's data model can serve a
  tree list without flattening it, in O(depth × log(branching + 1)) time (O(depth) with bounded
  branching); no tree list uses it yet.
- In a single-choice ListBox, moving the cursor chooses its row, as in desktop list boxes. A
  Select's drop-down list therefore gives its ListBox a holder of the highlighted row, and
  `onPick` stores it.
- A Select uses its drop-down list (with a search box) above 20 options; `htmlNative` overrides
  that. A native Select lists the "(None)" option first and an unlisted value last, as the
  drop-down list does.
- `useField`, `useEditorAction`, `getFieldFrameProps` and `getControlAttributes` take
  `UntypedEditorProps`, since they never use the type of the value, so that they accept props
  whose `value` is a union (as ListBox's are).

## 2026-12-17: preparing for React Native, and the React Native head

An audit found that the core used no browser APIs at run time, but its contracts assumed a browser
(bare text in ReactNode props, `id`-based labels, keyboard and mouse input). Questions are
condensed; answers are quoted.

> **P8.** Target React Native (New Architecture), or another JSX system such as Lynx?
>
> "Yes, let's target new React Native: first the preparatory changes, the actual head afterward"
>
> **F2.** Omit the "dom" library from the core's tsconfig, so that it cannot use browser APIs by
> accident?
>
> "accepted"
>
> **D1.** `m.Text` for head-neutral text?
>
> "not <span>?" (React Native cannot render `<span>`, so the entry is named `m.Span`, which also
> leaves `m.Text` free for the text shape of the drawing surface proposed in the events thread)
>
> **D2/D3.** NumberBox steppers and the mouse wheel?
>
> "I think if NumberBox has a step defined we should automatically add up/down buttons at right
> in HTML, but how could the UI work on iOS/Android and do you think the up/down HTML buttons
> should translate to synthetic key events? Also I'm skeptical about allowing mouse wheel for this
> (don't want user scrolling to inadvertently change user's form)"
>
> (The buttons call `stepBy` directly; on touch screens they are `−` and `+` side by side, at least
> 44 pixels each; the wheel no longer steps.)
>
> **P4.** Should Android's back button revert a TextBox, as Escape does?
>
> "That sounds too weird" (dropped)

Also settled:

- Long-press should open a `ContextMenu` on touch screens, including in the HTML head, and a
  tooltip should appear on long-press (or on a tap, for widgets whose tap does nothing). This
  belongs to the work on events, so the React Native head does not have it yet.
- Decided without asking (revisit if wrong): the package is `@loyc/hydral-native`; its demo is a
  workspace (`@loyc/hydral-native/demo`) so that the repository has one copy of React, which is
  pinned to the exact version that React Native requires (19.3.0 for React Native 0.89); its tests
  run with react-native-web in jsdom.

## 2026-12-17: HTML-like code for the React Native head

React Native renders no HTML elements, so head-neutral code writes `m.Span` and containers.
These decisions make code written as HTML easier to bring over. Questions are condensed; answers
are quoted.

> **D1.** Name the head-neutral text widget `m.Span`?
>
> "I like that name more than m.Text."
>
> **P10–P12.** Give `m.Span` the classes of HTML text elements (`<m.Span class="b">` is bold),
> add `display: block` to the style language (on native, a column whose text and Spans flow as
> one paragraph), and add a `class` prop beside `className`?
>
> "Okay do P10, P11, and P12." (The user asked for `class`: "I'd like to support a `class` prop
> directly, could we?")
>
> **P13/P15.** Turn `whiteSpace: 'nowrap'` and `textOverflow` into React Native's
> `numberOfLines` and `ellipsizeMode`, and list the pitfalls of the React Native head in the
> readme?
>
> "We'll have to document it in a list of footguns somewhere (and I the readme is the only manual
> I know of for now)", then "ok do P13 and P15"

Also settled:

- Floats matter: agentic-react-chat floats its margin notes. React Native cannot wrap text around
  a box, so its native version should put each note after its paragraph, or beside it on tablets
  (P14), while the HTML head keeps real floats.
- Decided without asking (revisit if wrong): `display` gained only `block`, not `inline`, since
  `m.Span` is the inline element and a native View cannot flow inside text.
- Pending: P9, a JSX runtime (`jsxImportSource: '@loyc/hydral-native'`) that turns `<span>`, `<b>`,
  `<div>` and the like into `m.Span` and containers, so that code written as HTML runs on native.

## 2026-12-18: API refinements after design review

Questions are condensed; answers are quoted.

> **F3 / P4.** Add `displayRange?: { min?, max?, step? }` for display-unit limits and step while
> keeping `min`/`max`/`step` in base units?
>
> "P4 yup"
>
> **F5.** Split flat CSS properties onto inline `style` and use a monotonic class counter in HTML
> `styling.ts`?
>
> "first thought: any props compatible with html's `style` prop should go directly on the style
> prop of the element, not a style element. I like the monotonic counter idea."
>
> **F6.** Type `Holder.set` with an explicit `this` parameter and remove `holdState`?
>
> "Agreed, add `this: Holder<T, TSet>` if existing code depends on it" / "Good point, we can just
> remove `holdState` (The library is Greenfield now, it'll go in a new npm package)"
>
> **F7.** Add `equals` to choice editors and add `MessageBoxProvider` + `useMessageBox()`?
>
> "optionEquals sounds reasonable (or just `equals`)" / "Hmm good point let's change that"

Also settled:

- `setReactivityAdapter` is renamed to `installReactivityAdapter`, and `installHead` accepts an
  optional `ReactivityAdapter` as well as add-on widget sets (in any order after the main head).
- `SplitPane` tracks `lastResized` (the pane that had focus when the separator was last moved) and
  uses it when both panes fit so switching focus never moves the separator.
- `Holder.set` uses `this: HolderGet<T, TSet>` (rather than `Holder<T, TSet>`) so `Holder<T>`
  remains assignable to `HolderGet<T>` while still rejecting detached `set` calls at compile time.
- HTML `styling.ts` keeps a flat property in the generated class when a nested self-rule (such as
  `&:hover`) sets the same property or shorthand family, so inline specificity does not beat `:hover`.

## 2026-12-20: `Holder.$name` and `holdTree`

> **D1.** Rename `Holder.name` to `$name` or a `Symbol` so nested objects in `holdTree(model)` do
> not collide with a model property named `name`?
>
> "$name"

As a result:

- `Holder.name` and `HolderGet.name` are renamed to `$name` across `@loyc/hydral` and
  `IssuesContext` lookup (`useField`).
- `holdTree(model, options?)` returns a Proxy whose root exposes child `HeldTreeNode` proxies (the
  root itself is not a `Holder`) and whose nested object nodes are both a `Holder<T>` and a parent
  of cached child nodes with dotted `$name` paths (`'hydraulics.pumpSize'`).

## SVG drawings

> **P1.** Install `svg.Svg` and its children with each head by default (option 1, a required
> `react-native-svg` peer for Native), or make SVG an optional Native add-on?
>
> "Hmm traditionally we have one-char registry names, it seems to me like it could just be
> `m.Svg`. Otherwise option 1 (that's a _required_ peer? OK I guess)"

`m.Svg` participates in widget layout. Its children use the `s` registry so names such as
`Text` and `Image` remain available for ordinary widgets. Keeping the attributes close to
React's SVG lets the HTML head install tag names directly, avoiding a wrapper per shape.

## 2026-12-18: widget events in every head

The SVG drawing work had added DOM-named pointer events (`DrawingEvents`) to shapes only, built on
React Native's responder. They became `WidgetEvents` (`events.ts`), which every widget's root takes.

> **P8.** Make the head-neutral events a superset (hover, wheel, buttons, modifier keys), with each
> head documenting what it never delivers, or only what React Native delivers by default (P9)?
>
> "P8"

> **P10.** Move the event types out of SVG (`WidgetPointerEvent`, `PointerHandlers` with capture
> variants, `button`, `buttons`, modifier keys, `preventDefault()`) and the native dispatcher out of
> `svgEvents.tsx`, adding a capture phase and long press as a context menu request?
>
> "sgtm"

> **P11.** Which widgets get the handlers: a drawing surface, its shapes and a plain `Box`, or all?
>
> "Box? Not sure. [...] near HTML most events happen on most elements and so we'd want as much
> coverage as is reasonable I figure"

So every widget's root takes them, and there is no `Box`.

> **P12.** Add `DrawingHandle.toViewBox(pageX, pageY)`?
>
> "is there a DOM API we could polyfill?"

So `DrawingHandle.getScreenCTM()` returns a `DOMMatrix`-like `DrawingMatrix` (made from the
browser's own in the HTML head, because Chrome's is an `SVGMatrix`, which has no `transformPoint()`;
`getViewBoxMatrix` computes it elsewhere), whose `inverse().transformPoint()` converts a pointer's
client coordinates into the viewBox.

> Also: "some way to translate long presses into right click events, and hover events if no right
> click handler takes it."

A long press of a touch is an `onContextMenu` request in both heads; in the React Native head, an
unprevented one gives hover events until the finger lifts (browsers already send hover events
for touches). React Native's own W3C pointer events, which are off unless the app turns them on,
are supported as an option ("may as well write the code for it").

Decided without asking: the React Native head builds pointer events from React Native's bubbling
`onTouch*` events, which every View gets by default, rather than from the responder, which only one
View holds; a widget's own handlers run after the user's on the same element; `preventDefault()`
does not stop a widget's own handling; a Draggable's `onClick` stays semantic.

Follow-up the same day:

> **P15.** Should a user's `preventDefault()` cancel a widget's own handling of the event (as in the
> DOM, where it cancels a built-in control's action, and as TextBox, ListBox, Menu and Modal
> already did for escape-hatch handlers), or only platform defaults (P16)?
>
> "P15 Sounds vaguely reasonable. So, if it's not a lot of work or a lot of code, I approve"

So `mergeProps` (now in the core, for both heads) skips a widget's own handler of a prevented
event. React Native widgets that react to touches through the responder or a Pressable cannot
be cancelled this way.

> **P14.** A `c.Box` (a `FlexCol` without a gap)?
>
> "How about a c.Div default-styled `display: block`?"

> "As a general rule if a click event isn't handled by anything it would be nice to produce a
> hover for it instead, could we? (end-developers should have some way to tell it's not a real
> hover, and likewise long press treated as right-click/hover should have that same tell)"

In the React Native head, a tap whose path has no `onClick` handler hovers until the next touch.
The tell is `pointerType` 'touch', which a real hover never has and which browsers already give
the hover events of touches; so context menu events now carry `pointerType` too.

> "Could we ensure that at least one of the fingers report the state of the others so that
> developers could get the convenience of all fingers in one event? [...] It's good to retain
> compatibility with the DOM so that code is easy to port, but yeah, all fingers together is
> obviously convenient"

So widgets take the DOM's touch events (`onTouchStart`... with `touches`, `targetTouches` and
`changedTouches`), which both React DOM and React Native have, and pointer events gained the DOM's
`isPrimary`, for following only the first finger.

## 2026-12-19: one settings object for setting up the widgets

> **P17.** `installHead(...items)` told heads, reactivity adapters and translators apart by their
> types. Replace it with a settings object, `installHolders({ heads, reactivity, translators })`?
>
> "Call it initUi instead of installHolders." (So: `initUi(settings: UiSettings)`.)

## 2026-12-19: `@loyc/hydral-html-3d` — 3D-backdrop + HTML-foreground head (Phase 1)

For non-game web apps, pure WebGL UI (`@react-three/uikit`) loses native OS text, copy-paste,
Ctrl+F, and accessibility and duplicates all 38 widgets. We chose the synced 3-layer hybrid
(`@loyc/hydral-html-3d` composing with `@loyc/hydral-html`, originally prototyped as `@loyc/hydral-three`) in
two phases. Questions are condensed; answers are quoted.

> **D1.** Pure WebGL 3D (`three` + `@react-three/fiber` + `@react-three/uikit`) or a synced 3D
> backdrop with HTML/CSS foregrounds (`D1b`), and in phases?
>
> "I figure, outside the game use case, it might be best to combine 3D lighted backdrops with
> HTML/CSS foregrounds, is that possible?"
>
> "OK I'd like you to build in phases. First the S5 system with normal unlighted CSS and clip-path
> for occlusion ― you're thinking of special code in SplitPane I take it ― and then fancy CSS
> lighting as phase 2"

> **S4.** How far should an overlapping covered `SplitPane` pane lean?
>
> "the nonfocused one tilts when leftSize + rightSize > width (or similar for the vertical
> variant), and if the left side is focused then width - leftSide pixels of the right side would
> normally be covered. What I want to do is tilt it enough that only (width - leftSide) / 2 pixels
> are covered instead."

> **Lighting & defaults.** How should light/dark mode, default lights, and textures work?
>
> "And actually, figure out how to make the existing demo look nice between those phases. I'm
> thinking there are reasonable default places for lights, especially the edges of containers, but
> we also need to get textures somehow"
>
> "Light mode versus dark mode strikes me as achievable by changing only the lighting and the font
> colors"

As a result:

- `@loyc/hydral-html-3d` composes with `@loyc/hydral-html` (`html3dHead` extends `htmlHead` with 3D-aware
  `SplitPane`, `Scroller`, `GroupBox`, `FlexRow`, `FlexCol`, `Div`, and `ListBox`) and depends only
  on `three` (no `@react-three/fiber` or `@react-three/uikit`).
- `<Stage3d>` mounts three synchronized layers sharing one off-axis camera projection (matching
  CSS `perspective` + `perspective-origin` identically): Layer 1 back WebGL canvas (lit
  normal-mapped PBR surfaces), Layer 2 middle HTML/CSS 3D widgets, and Layer 3 transparent front
  WebGL canvas (`pointer-events: none`, outer 3D bezel + visibly mounted edge sconces).
- `SplitPane` hinges the covered overlapping pane along its outer edge, computes the exact
  perspective-aware half-covered tilt angle (`computeHalfCoveredTilt`, clamped to `maxLeanAngle`),
  and applies a live local `clip-path: inset(...)` (`computeClipInset`) plus frustum-aligned WebGL
  clipping planes (`buildScreenClipPlanes`) so covered HTML and fixtures never bleed through a
  transparent focused pane.
- Textures are generated procedurally as tileable tangent-space normal maps (`DataTexture`:
  `plaster`, `fabric`, `brushed`, `grain`, `leather`) with zero external assets, plus optional
  `normalMapUrl`.
- Light mode vs. Dark mode (`LIGHTING_PRESETS`) keeps the same neutral `#d4d9e0` surface albedo and
  changes only the room lighting (`ambientLight`, `fillLight`, sconce multiplier) and CSS text/line
  variables.
- Pending Phase 2: exporting 3D light coordinates/directions as CSS custom properties
  (`--light-0-x/y`, `--light-0-dx/dy`, `--light-0-angle`) for specular bevels and glowing borders
  on HTML foreground controls.

## 2026-12-20: `c.Html` and accessibility props, for agentic-react-chat

agentic-react-chat, rebuilt on the registries, needs HTML features outside the widgets (floats,
iframes, xterm terminals, raw `<svg>` markup, DOM refs) and ARIA attributes and tooltips on every
widget, in every head. Decided without the user (who was asleep); revisit if wrong:

- **D40.** `c.Html` (`HtmlProps { children?, fallback? }`, plus `HtmlExtras`) renders `children` in
  heads that render to the DOM and `fallback` in others. It has no root element and does not
  extend `WidgetProps`, so that it adds nothing around the HTML; it is not `reactive()`, since it
  reads no state.
- **D41.** A `Head` says whether it renders HTML with `rendersHtml?: boolean`, and `initUi`
  records the value of the last head that has one, which `isHtmlHead()` returns (false until
  then). A flag on the head, rather than on its `c.Html` component, survives overrides such as
  `{ e: { TextBox } }` and spreading (`html3dHead = { ...htmlHead, ... }`). `nativeHead` says
  `rendersHtml: false`, so that installing it after `htmlHead` resets the flag.
- **D42.** `WidgetProps` extends `WidgetAccessibilityProps`: React's `AriaAttributes`, `role?:
  AriaRole` and `title?: string`. GroupBox, Expander and Modal already had a `title` (a heading,
  a `ReactNode`), so their props omit `WidgetProps.title`, and they keep their headings.
- **D43.** `pickAccessibilityProps` (core) picks the defined ones. The HTML head adds them in
  `useWidgetStyle`, and the React Native head in `useWidgetEvents`, since every widget spreads
  those hooks' results on its root; an editor's root is its frame (`m.Field`, through
  `getFieldFrameProps`), which leaves the label naming the control. Where a widget sets an
  attribute after spreading its root props, such as a Menu's role `menu`, the widget's value wins.
- **D44.** The React Native head passes `role` and the `aria-*` props that React Native's Views
  take (`toNativeAccessibilityProps`), turning `'true'` and `'false'` into booleans, and ignores
  `title` (a TODO: show it on a long press).

## 2026-12-20: `@loyc/hydral-html-mui`, the MUI head

The user asked for a head for the newest MUI (9.6), "probably called html-mui", built
autonomously. Decided without asking (revisit if wrong):

- **D1.** The head extends `htmlHead`, as `@loyc/hydral-html-3d` does, replacing the widgets for which
  MUI has components (see widgets.md) and keeping the HTML head's other widgets. A head written
  from scratch would have duplicated the layout widgets, which MUI has no counterparts for.
- **D2.** To share behavior rather than copy it, `@loyc/hydral-html` exports hooks that its widgets
  now use, for heads built on it: `usePopup`, `useOverlay` (which now reads its element when it
  needs it, since MUI's portals render a render late), `closeLastOverlay`, `useMenuItems`,
  `useListBox`, `useComboBox`, `useDropDownSelect`, `useDropDown`, `useVirtualRows` and
  `SelectList`.
- **D3.** MUI 9.6 has no `NumberField`, so (per D11 of 2026-12-17) NumberBox is an
  `OutlinedInput` that parses as the other heads do.
- **D4.** The default label placement is `border` (MUI's floating label; D12 of 2026-12-17 lets
  each head choose).
- **D5.** Roots get `h-Mui<Type>` classes instead of `h-<Type>`, so the HTML head's style sheet
  does not fight MUI's styles.
- **D6.** (Replaced by D6b below.) Menus, tabs and lists keep the core's keyboard behavior (e.g.
  submenus, typing a letter, Delete closing a tab) rather than MUI's: a handled key stops there, so
  MUI's `MenuList` and `Tabs` do not move the focus again.
- **D7.** `HtmlHeadColors` sets the HTML head's `--h-*` colors from the MUI palette, so the widgets
  that the MUI head borrows match the theme, including dark mode.
- **D8.** The conformance test of MessageBox timers advances fake time 20 ms before counting
  timers: jsdom schedules a rendering frame when the focus moves, as when MUI's Dialog focuses
  itself.

### Review of the MUI head (2026-12-20)

> **D6b.** Should the MUI head's menus and tabs replace MUI's keyboard handling with the core's
> (one behavior in every head), or let MUI move the focus and add only the keys MUI lacks? MUI's
> handling also swaps ArrowLeft and ArrowRight in right-to-left text, which the core's did not
> (B1), and its typing matches several letters.
>
> "Why do you hesitate to go with the "extend MUI's existing way" approach?" ... "yes on P7 and B1"

So MUI's `Tabs` (with `selectionFollowsFocus`) and `MenuList` move the focus with arrow keys, Home
and End, and `MenuList` also handles typing. The core adds Delete on tabs, and Enter, Space,
Escape, Tab and the submenu arrows on menus (`getTabKeyAction` without an axis,
`getMenuKeyAction` with `headMovesFocus`). The core's arrow keys now follow the text direction
(`ListAxis`).

## 2026-12-20: Headings, and HTML elements for Spans

> **P1.** Add `m.Heading` with `level: 1 | 2 | 3 | 4 | 5 | 6`, which the HTML head renders as
> `<h1>`...`<h6>` and the React Native head as a `<Text role="heading">`, styled through the class
> `h<level>`? (P2, the alternative: style `<c.Div class="h2">` like a heading, losing the HTML
> element.)
>
> "yes add m.Heading support in all heads."
>
> "Also could we do something so that <b> comes out as <b> in HTML head?"

So the HTML head's `m.Span` renders the element that its first `spanTagSheet` class names
(`getSpanTag`): `<m.Span class="b">` is `<b class="h-Span b">`. Decided without asking (revisit if
wrong): the MUI and 3D heads borrow the HTML head's Heading (MUI's `Typography` variants are far
larger, e.g. h1 is 96px), and default headings keep the browser's margins, which do not collapse
in React Native or in flex containers.

## 2026-12-20: HTML-like JSX (`@loyc/hydral/jsx`)

P9 (a JSX runtime that turns lowercase tags into widgets) and P16 (wrapping any JSX runtime, so
that it composes with others such as Emotion's) became one feature. Questions are condensed;
answers are quoted.

> Should the runtime be able to forward to another runtime?
>
> "I'm thinking we should at least _be able to_ forward to a non-React "underlying" jsx()
> function after converting the lowercase args we support." ... "let's make "supporting
> HTML-like elements" an optional feature" ... (on rejecting unknown props in development builds)
> "agreed"
>
> **Name** of the function that wraps a runtime (`makeHtmlLikeJsx` was proposed): does it belong
> in non-HTML heads rather than core? (No: it maps tags to the registries, which every head
> fills, and in the HTML head the widgets still render `<b>`, `<h2>`...)
>
> "convertJsxTagsToWidgets"
>
> On the per-element cost: "This is a very hot path. Make it as efficient as you can."

So a wrapped `jsx` passes components straight through after one `typeof` check, and converts a
lowercase tag by looking it up in a `Map` and changing `props` in place, as React 19's `jsx()`
also owns its `props` object; nothing is allocated per element. Only `jsxDEV` checks props.

Decided without asking (revisit if wrong):

- The import source is `@loyc/hydral/jsx`, not `@loyc/hydral`: TypeScript and Babel import
  `createElement` from the import source itself when a `key` follows a spread, and the core's
  root does not depend on React.
- The tags are `span`, the `spanTagSheet` text elements, `div`, `p` (a `c.Div` with the class
  `p`, which `blockTagSheet` gives HTML's margins), `h1`...`h6` and `br` (`"\n"`, or `<br>` in
  heads that render HTML). Tables wait for the grid (P19, P21, P22); `<a href>` waits for a link
  widget.
- Other lowercase tags reach the underlying runtime unchanged rather than throwing, so HTML heads
  still render them; the types reject them.

## 2026-12-20: `globallyReplaceElementCreation`

`@loyc/hydral/jsx` converts only the JSX of files that opt in, so elements that libraries create
with lowercase tags still crash heads that cannot render HTML. Questions are condensed; answers
are quoted.

> **P18.** Patch React's own element creation functions, for the whole app?
>
> "P18 yeah that could be an option of initUi (globallyReplaceElementCreation)? What are the
> pitfalls? So far what comes to mind is a library may rely on Being able to scan the In memory
> object form of JSX, and If an app only uses @loyc/hydra for a portion of the app Then everything
> could go horribly wrong in the rest of it. Well, document the pitfalls in source."
>
> "Next: do P18 in one commit"

So `UiSettings.globallyReplaceElementCreation` replaces `createElement`, `jsx`, `jsxs` and
`jsxDEV` on the CommonJS module objects of React's modules (`tsx/global.ts`), which compiled code
reads them from at each call; false restores them. Its doc comment lists the pitfalls. Decided
without asking (revisit if wrong): `initUi` throws if the head renders HTML (pitfall 2), and the
replaced `jsxDEV` ignores props that a widget lacks instead of throwing, since the app cannot fix
a library's elements. `convertCreateElementTags` became public, so a custom import source can
also convert its `createElement` fallback (F4 of the review of `@loyc/hydral/jsx`).

## 2026-12-20: Grids (`c.Grid`, `c.GridRow`)

Head-neutral code needed a substitute for `<table>`. Questions are condensed; answers are quoted.

> **P19.** `c.Grid` with a `columns` prop, `colSpan` but no `rowSpan`, rendered as a CSS grid by
> the HTML head?
>
> "we need to support either tables or css grids for sure" ... "we should be able to support
> colSpan horizontal spanning right? (bult not vert)" ... "Hmm columns require css in html,
> right? ... I wonder if supporting column specs expressed in stylesheets might be
> valuable/important"
>
> **P21.** How should columns be sized?
>
> "I'm told col width `auto` is effectively `minmax(min-content, max-content)`. Maybe we should
> support minmax explicitly and then make `auto` behave very similarly without going whole-hog
> into spec compliance." Then: "by "not whole-hog spec compliance" I would like to keep behaviors
> that people find useful and drop things that tend to be footguns ... decide how to implement
> based on your extensive knowledge."
>
> **P22.** Row widgets?
>
> "in HTML there are styles that don't work when applied to <tr> and <table>, like I think if you
> set padding it doesn't give padding to the `td`s. I wonder if we could fix that in all our
> heads including HTML."

So:

- Columns are style properties (`gridTemplateColumns`, and `gridColumn: 'span N'` on cells),
  which style sheets can set; `columns` is a shorthand. The syntax keeps lengths, `fr`, `auto`,
  `minmax()` and `repeat()`, and drops named lines, `auto-fill`/`auto-fit`, areas, explicit
  placement and row spans.
- `1fr` means `minmax(0, 1fr)` in every head, since CSS's floor at the longest word lets one long
  URL widen a grid past its container.
- `computeGridColumns` follows the browser's track sizing (equal growth up to each column's
  content, then `fr`, then stretching `auto` columns), except that an `auto` column's minimum is 0,
  since React Native cannot measure the longest word.
- `c.GridRow` is a subgrid in HTML, so a row's background covers the gaps; its padding and
  borders inset its outer cells in every head. Padding on a row does not pad each cell, which
  would be surprising; `'& > *': { padding }` does that in every head.
- Decided without asking (revisit if wrong): a grid without columns gets one `auto` column per
  cell of its widest GridRow, so that `<table>` works without them; the native head re-measures
  `auto` columns when the Grid renders, not when a cell renders alone; it reads spans from cells'
  own `style` props only. `@loyc/hydral/jsx` maps `table`, `tr`, `td`, `th` (bold, through
  `blockTagSheet`, formerly `paragraphSheet`), `thead`, `tbody` and `tfoot`.

## 2026-12-20: `@loyc/hydral-tui`, the terminal head

The user asked for a head for text terminals that works in Node.js 24 over SSH, with one "pixel"
per character for text but layouts in pixels (10px by 20px per character), between-widget rows
decided from the sum of margins, paddings and borders, decorated headings, and ways to hover and
right-click without a mouse. The design, its findings and its decisions are in
[tui-head.md](tui-head.md) (S10 has the user's answers); in short:

> **D1.** Our own renderer on react-reconciler and Yoga (P1), Ink 8 (P2), or a React Native shim
> (P3)? **D2.** Lay out in pixels and then round (P4), or round the edges to cells and then lay out
> in cells (P5)? **D3.** F1 (or Alt+H) hovers the focused element, Shift+F10 or the Menu key asks
> for its context menu, and a hint mode comes later?
>
> "I pick P1 and P5." ... "It would be great to show the current widget's tooltip or InfoTip when
> the user presses F1 [...] Can we allow Ctrl+H instead of Alt+H or is it reserved for backspace?
> Otherwise your D3 proposal sounds sgtm."

So F1, Ctrl+H and Alt+H hover the focused element, and a Field shows its tooltip or InfoTip while
the keyboard hovers it; a text box takes Ctrl+H as Backspace, since legacy terminals send the same
byte for both. The user also asked for every label placement (labels on top in three rows, border
mode in two with box-drawing characters), for a form's controls to share one width as in the HTML
head, and for no module-level state about a terminal, and dropped the request to use colors
instead of bold and italic once shown that terminals have them. Decided without asking (revisit if
wrong):

- **D4.** The half of the native head's styling that does not depend on React Native moved into
  the core as `makeEngineStyler` (P6); sharing the event emulation (P7) was dropped, since the
  terminal's differs (real hover from some terminals, hover keys).
- **D5.** Two borders separated only by margins share a row or column when the run between them
  rounds to too few cells for both: the margin gets -1 cells, the boxes overlap, and the painter
  joins the box-drawing characters. That is what turns border-mode fields into one grid.
- **D6.** In a `display: block` container, the margins between children collapse as in CSS
  before rounding, and the head's headings have 28px margins, which make one blank row both after
  text and after a heading's line. The core's `borderStyles` gained `double` and `hidden`.
- **D7.** Each input event is a discrete React update that renders before the next, since a chunk
  of input can hold several keys. Where the app sets a text box's text, the caret goes to its end;
  focus does not select the text (Tab does in browsers, but a text box cannot tell how the focus
  came, and a Select's search box and a ComboBox get the focus after their first key).
- **D8.** Inline mode (M5) is an option of `renderTui` (`inline: true`): the app draws in as many
  rows as it needs below the prompt, scrolling the screen to grow, and leaves its last frame there
  on exit. The SSH demo server, hint mode and `m.Svg` (M4) are not built yet.

## 2026-12-20: `@holders/*` becomes `@loyc/hydra*`

The design is now less about `Holder` than about swappable heads, so the packages took a
many-headed name, in the npm scope `@loyc` (after loyc.net). (On 2026-12-22 `hydra` became `hydral`;
see the last entry. This entry keeps the names of its time.)

- `@holders/core` became `@loyc/hydra`, because apps import from it directly (`@loyc/hydra/react`
  reads better than `@loyc/hydra-core/react`). Every other `@holders/X` became `@loyc/hydra-X`,
  e.g. `@loyc/hydra-html`, and its folder moved with it.
- The `Holder` API keeps its names: `Holder<T>`, `holdValue`, `holders.ts` and so on.
- The native demo app became `HydraDemo`, with the reverse-domain id `net.loyc.hydra.demo` (after
  hydra.loyc.net), and the HTML head's CSS names (`holders-head`, `holders-theme-N`...) became
  `hydra-head`, `hydra-theme-N`...
- Hydra moves to a new repository, github.com/loycnet/hydra; qwertie/holders stays the home of
  the old `holders` library, so the readme still links there for tag v5.0.1.

## 2026-12-21: `preview`, plain widgets, and the next batch of widgets

A batch of widgets (dates and times, colors, password boxes, progress bars, images, links) began
with a way to see values the user has not confirmed yet, which a color wheel and a Slider both
need.

> **Q9.** Should a color picker have an `onColorChosen` event, so that apps can keep a list of
> recent colors without one entry per pointer move?
>
> "Maybe we should broaden it beyond color. A Slider moves similarly and we can either spam the
> setter or spam a separate function, either an event handler (with full event object) or
> something simpler. In both cases the user might prefer spamming the setter or prevent the
> widget from doing that"
>
> **P18.** `EditorProps<T>.preview`: with it, an editor previews values and sets only confirmed
> ones; Escape previews the original value.
>
> "rather than preview just receiving intermediate values it should receive all values. I wonder
> if we could type it `preview?(value: T, isBeingSet: boolean, props: EditorProps<T>): void`
> [...] when `preview` is provided on TextBox, we should avoid calling the setter until onblur.
> For checkboxes and radios I'd not wait for blur but instead set isBeingSet always. For Stepper
> [...] consistency with other widgets suggests always waiting until press is released."
>
> "for Select and (depending on implementation) ListBox, users may drag or otherwise select items
> visually without confirming the choice so let's `preview(v, false, p)` for that too."
>
> **P17.** Widgets made of other widgets ("plain" widgets, such as `PlainDateBox`) register
> themselves when imported (`import '@loyc/hydra/react/dateBox'`), which also makes `e.DateBox` a
> required registry entry in TypeScript; React Native's Metro bundles every module that a
> registry could load, so registering them all by default would cost every app space.
>
> "Putting unused widgets in the app is bad." / "plan sgtm"
>
> **Colors and times.** A number, a string, or Temporal?
>
> "I'd like to use the "codec-based" approach with 0xAARRGGBB-format numbers and with default
> string conversions so people don't usually need to know about the integers [...] Likewise
> let's use time of day in milliseconds, no Temporal."
>
> **P14.** Store transparency rather than alpha in the top byte (0xTTRRGGBB), so that `0xFF0000`
> is opaque red? "good idea". **P15.** Editors write back the type they read (a string or a
> number; a `Date` or `"YYYY-MM-DD"`)? "sgtm"
>
> **Password boxes.** "`masked` is only a clear name if you already know what it does. I favor
> `isPassword`, but want a shortcut for installing a reveal button."

As a result:

- `preview` exists on every editor (this commit). Multiple-choice ListBoxes still store on cursor
  moves, because toggling and extending a selection start from the stored value.
- Coming next: `NoneOptionProps<T>`, which requires `noneValue` unless T includes undefined (a
  `Holder<string>` must not receive undefined from a "(None)" option); `isPassword?: boolean |
  'alwaysHide'` on TextBox, where `true` shows a reveal button; `m.ProgressBar` (determinate),
  `m.Image` and `m.Link`; `e.DateBox` (a `Date` at UTC midnight, or `"YYYY-MM-DD"`), `e.TimeBox`
  (milliseconds since midnight; the docs warn that on a day when DST starts or ends, a time of day
  differs from the time elapsed since midnight) and `e.DateTimeBox`; and `e.ColorSelect`, a drop-down
  of `e.ColorChoice`, which combines `e.ColorWheel` (hue and saturation), `e.ColorBar` (lightness or
  opacity) and `e.PresetColors` (a choice editor whose option labels are tooltips), with
  `noneLabel`, `noneValue` and `noneColor` for a "default color".

## 2026-12-22: icons (`@loyc/hydral-icons`, `-more`, `m.Icon`)

No package exported Material icons, including two-tone ones, as plain path data under a clear
license (`@mdi/js` is close but stale, with icons of unstated licenses), so Hydral generates its own.

> "I prefer path data over svgs though (smaller, don't need to parse them) so if Haiku can't find
> anything I'd go back to making our own package"
>
> "could we make a package with all of the two-tone icons from Material Icons as paths, plus all
> the new icons from Symbols as paths? Then pick terminalText for each icon ― with a number from 1
> to 4 indicating how many "stars" the match is"
>
> On the data shape: "I was thinking of something that's primarily unicolor with some kind of
> "accents" whose color can vary by theme" — layers, bottom first, with a `color` role; the
> two-tone layer's role is `'faint'` ("D4 yes"). Outlined only: "outlined is best and we only
> need that". No prop to reinterpret an icon (e.g. fill its interior): "Not sure yet that it's
> worth having a special Icon prop to reinterpret the icon".
>
> Terminal text: mandatory ("I'd just make it mandatory"), 1-2 cells, possibly two 1-cell
> characters; emoji only as an optional `terminalEmoji`, used by terminals known to draw them,
> because a missing glyph can't be detected.
>
> Size: "I am a little concerned people might look at the total size of our libraries and go "no
> I want something lightweight"" — so the 1000 most popular icons are in `@loyc/hydral-icons` and
> the rest in `-more`, and core keeps copies of its few icons ("we just duplicate the icons we use
> in core") instead of depending on either package.

## 2026-12-26: the manual's icon page (`manual/src/icons/`)

The page searches both icon packages. Only the manual, which is private, depends on them.

> "when the user has not searched for anything, we should start by showing just the top 1000 icons"
>
> **D1. Should search understand synonyms?** "Yes, that would make the UX dramatically better."
>
> **D2. Plain `<svg>` elements, or a Hydral UI?** "I'm not seeing why a Hydral UI for this shouldn't be
> fast, so let's start with that."

- The published icons have no synonyms or terminal quality (the stars of
  `terminal.json`), so `loycnet/hydral-icons` writes both to `iconInfo.json` here, which is committed. That
  needs no release of the icon packages, and keeps the data out of them.
- Google's search tags were the synonyms at first, but found too much ("'options' finds like 200 icons").
  Hundreds of icons have such tags, even `search` and `share`. So Claude Sonnet 5.6 chose 2 to 10 synonyms for each
  icon ("OK use Sonnet 5.6 on Medium for this"), and "options" now finds 27.
- Search ranks a whole word of an icon's synonyms as high as one of its name, and then goes by popularity.
  When name words ranked higher, "gear" found dozens of icons such as `MailGear` before `Settings`.

## 2026-12-22: the reference manual (`manual/`)

The manual is generated from the doc comments, so that no documentation is written twice:

> "could we generate a reference manual from the source code that includes example code as running
> demos? We'd have to design it with care so that the example code snippets are quite compact while
> still being runnable"

- **Several heads on one page.** The registries (`e`, `c`, `m`) are global, and widgets reach each
  other through them, so passing an example other registries would not be enough. A context that
  chooses the head would slow every widget down, in every app. Iframes would isolate everything but
  clip popups. So each head is bundled with its own copy of the core. The one conflict was the
  names of the classes that `getNodeClasses` generates; each copy now has its own prefix: "I'd take
  that then. I expect no one to call installTheme. if they do and it changes the whole page, that's
  hardly the end of the world."
- **What readers see.** "I'm thinking we have six tabs per example: five heads plus "Edit code", first
  and default tab: HTML." The code is a whole module without `initUi`, and what runs is what it
  shows: "it's mostly better to show less code. I think it best if we can use only a single import
  statement by default [...] Simpler to always import c, e, m rather than detect what's needed."
  TypeScript annotations are allowed, and ignored. Later: "Add a checkbox on right side of the tabs
  [...] for 'Code below'. Could we then make the code below editable and remove the 'Edit code' tab
  when this is checked?" And: "I'd make that checkbox _unchecked_ by default except for that intro
  example; I'd like the manual to have gallery pages with lots of widgets without code cluttering
  it up." So each example has its own checkbox, and checking one does not move the others. The
  "Edit code" tab shows the code alone: "there should not be a preview pane (that's what Code below is
  for)".
- **The playground** is the same component, for bigger examples: "the full-screen playground component
  is better as a side-by-side view for immediate feedback."
- **Components** have a section of their own, above the API reference: "In the top-level Components tree
  below Getting started put sections Editors (e), Containers (c) and Misc (m). Clicking one of those 3
  shows a gallery, with subpages for each component." They come from the doc comments of `Editors`,
  `Containers` and `MiscComponents`, read with the TypeScript compiler (`manual/scripts/readWidgets.ts`), which
  knows the interface and the head that each prop comes from; TypeDoc's pages do not say.
- **What examples show.** "I want all the examples to include all commonly used properties including
  optional ones, but try to keep the one-liner examples [...] as one-liners [...] Probably we want a max of
  around 94 characters of JSX. For widgets where all the commonly used props don't fit on one line, I think
  we should offer two examples (as one, in a <FlexCol>), one of which is a one-liner." And: "in that case
  the second example can be a little more generous with which options it demonstrates".
- **Props tables.** "one props table, unique props first, but I'd like rows [...] for 'Inherited from
  BaseInterface'", made with the `datatable-tree` package "so that we and users can collapse sections of
  the prop tables", and head-specific props "in a subsection whose parent row shows how to import to
  get those props". The groups shared by the fewest widgets come first; those shared by most widgets,
  and those of heads, start collapsed.
- **Label placement.** "the editors page should offer a way to change the label placement prop
  ('left'|'top'|'border'), can we have one picker for the whole Editors page?" The picker sets the
  `LabelPlacementContext` of every example; "Default" leaves the choice to each head.
- **Tooltips.** "we should also have a checkbox controlling whether tooltips are shown as InfoTips
  (enabled by default)". It is in the same picker (`EditorLookPicker`), and sets `TooltipModeContext`.
  Its "Read-only" checkbox sets `ReadOnlyContext`.
- **Width of editors.** "The default maximum width of almost all the widgets is too high in the
  Editors (e) Page and sub pages [...] Let's put demo widgets in a 600px-wide container instead; Do not
  reduce the width of the outer container with the tabs though." Then: "better reduce that width limit
  to 480px".
- **Errors** in the code show at the bottom of the example, so that it does not jump while one types.
- **Themes.** Each head exported its own `installTheme`, so code that installs a theme worked in one
  head only. "how about if `installTheme` were a pluggable function on `m`?" So `m.installTheme` is the
  one entry of the registries that is not a widget; the heads' exports remain, for themes that suit
  one head.
- **`atStart` and `atEnd` of `TabStrip` and `Tabs`** came from the check box beside an example's tabs:
  Hydral's Tabs should have a prop for filling the leftover space. They have the names that `FieldProps`
  uses. Since a `tablist` may hold tabs only, they are outside it, in the strip's root.

## 2026-12-22: Preact and React 18

"while components require React (actually, would it be compatible with Preact et al?)", then "please
make it work with preact/compat and check on that possible React 18 bug". `npm run test:compat` runs
the tests of the core and the HTML, 3D and MUI heads with React 18, and all but MUI's with Preact 10
and 11. What it took:

- **`ref`:** React 18 and Preact 10 pass it only through `forwardRef`, so `m.Button` ignored its `ref`
  there. `reactiveWithRef` makes such widgets; `m.Svg` uses it too.
- **`autoFocus`:** Preact only sets the attribute, so in Preact the HTML head watches for controls
  that are added with it, and focuses them (`hydral-html/src/basics/autoFocus.ts`), a moment later than React.
- **Events are the browser's own** in Preact: their fields are read-only (`addPointerFields`), and they
  do not pass from a portal to the component that rendered it (`InfoTip`).
- **MUI's head** fails about 100 tests with Preact; whether MUI, Emotion or the test setup is at fault
  was not determined. `globallyReplaceElementCreation` is for native and terminal apps, which need
  React anyway.

## 2026-12-22: third-party components

"It should be possible to use datatable-tree in hydra with no changes. [...] ensure there is a prominent
page in the manual about the possibility of 3rd-party react components, using datatable-tree running on
that page on all heads". It works through `@loyc/hydral/jsx/jsx-runtime`, which a bundler gives the package
in place of `react/jsx-runtime`. What that needed:

- **`GridProps.rowsOnly`**, which `<table>` sets. Table libraries render rows in components, which a
  Grid otherwise takes for cells. Counting the columns of such rows would need another pass, so the
  grid needs `columns`.
- **A terminal `c.Grid`.** The column sizing of the native head's Grid became the core's `useGridLayout`,
  which rounds to whole characters for the terminal.
- **Earlier cells are drawn over later ones** outside HTML, for pinned columns: a cell that a component
  renders cannot tell the box that its row puts it in its `zIndex`. `position: sticky` remains
  HTML-only; elsewhere the page's example moves the pinned cells by the Scroller's `scrollX`.
- **`SvgProps.fallback`**, which the terminal head shows even once it can draw, as a drawing the size of
  a sparkline has too few cells: "I will be adding SVG support to terminal (it's no good for sparklines
  since it'll need lots of cells)".
- The manual's tests share one Vite server, so there `jsxRuntimeForTests.ts` chooses datatable-tree's
  runtime by head at run time; the heads' bundles use the plugin that the page shows.

## 2026-12-22: Small bundles, and preparing for server-side rendering

"I want to minimize normal bundle size for apps specialized to one head, or only HTML heads [...] I want
the library to be perceived as slim and something people would like to use everywhere". The manual's
page about bundle size shows measured sizes; `manual/src/bundleSizes.json` records them in each commit.

- **The style compiler** is needed only for themes and nested styles. "User can provide their own styles
  so can we really elide the compiler?" So `htmlHead` keeps it ("OK, And we'll need to explain how to
  avoid the compiler for anyone trying to save space, probably on the same page as we talk about sizes of
  specific example bundles"), and an app that picks its widgets adds `htmlStyles` if it needs it.
- **CSS compiled in advance** makes a form with its own choice of widgets about 5 KiB smaller, and
  `htmlHead` about 2 KiB bigger, since CSS text repeats selectors that the style sheet's objects nest.
  Native CSS nesting would win back only 0.2 KiB.
- **Server-side rendering**: "I don't need to support server side rendering right now, but would like to
  adjust things so that it's possible in the future." So classes of nested styles are named by a hash,
  all CSS goes through `setStyle` (hydral-html/src/css/styling.ts), which a server could redirect, and
  `serverRendering.test.tsx` renders each widget without a DOM and hydrates it. What is missing: the
  styles in the server's HTML, and a language per request, since `setLanguage` is global.

## 2026-12-22: aliases (`e.Boolean`, `e.Number`...)

"I want hydra to offer the concept of default controls of a type category, e.g. default number editor
could be NumberBox or Slider, [...] and then code could say something like `<e.Boolean.../>`".

- **Defaults:** "e.Switch is a better default for e.Boolean. I also prefer ToggleButtons over
  RadioGroup". `e.MultiChoice` edits several options, so it is a ToggleButtons rather than the
  CheckBoxGroup first proposed; `e.Choice` stays a Select, which suits any number of options.
  `e.Number` is a NumberBox even with `min` and `max`, since a Slider is imprecise over wide ranges
  and assumes 0 to 100 without them.
- **Props:** the first proposal took only the props that all editors of a type share. "I'd actually
  prefer that <e.Number> support what other standard number editors understand as optional(obviously)
  props". So `NumberProps` is an intersection of the editors' props. `ChoiceProps` leaves out those
  of a ListBox, such as `cursor`, and `StringProps` those of a ComboBox, which requires a `list`.
- **Apart from the widgets:** "make sure that the type-based ones are visually separated from 'harder'
  widgets in the manual and in source code. [...] maybe a single page called Aliases which should sort
  first?" So they are in `aliases.ts`, and in the interface `GenericEditors`, by which
  `manual/scripts/readWidgets.ts` recognizes them.
- **No `e.List`:** it was a ListBox at first, but that name says how a widget looks rather than what type
  of value it edits: with `multiple` it duplicated `e.MultiChoice`, and otherwise `e.Choice`. "let's remove
  e.List and just think about how we should nudge e.ListBox to be (1) more similar to datatable-tree's
  while (2) compatible with e.Choice".
- **The "(None)" row of a ListBox** (`noneLabel`, `noneValue`) lets an `e.Choice` be a ListBox without losing
  it. "Adding the None option to the beginning of the list sounds like an obnoxious thing to implement", as
  is counting it as row 0: "adjusting all indexes by one is not a good idea. I'd say that IF you need an
  "index" for the none row, make it -1. Draw it separately and place the list items after it."
- **`list`, `getLabel` and `getKey`** (formerly `options`, `optionLabel` and `optionKey`): "I think we
  should rename that to `list`", like datatable-tree's prop. All choice editors share the names, so that a
  ListBox can still be an `e.Choice`. The prose still calls the items options, as ARIA does.
- **`selection` of a ListBox** comes from datatable-tree's ListBox: "Perhaps `value` could be a convenience
  property for `selection`". Unlike there, it is a holder of an array rather than a mutable set, as in
  ToggleButtons; and without it, nothing can be chosen, since the app could not read the choice.
- **Not done:** defaults for a part of the UI, which would need a React context.

## 2026-12-22: colors as numbers in styles, and lines under popups

- **Numbers as colors in style objects** (`borderColor: 0xff0000`): "I think so, though then there is a risk
  for rare users avoiding use of the CSS compiler". React would take the number for pixels, and the
  browser would ignore the property. In fact flat styles bypass the compiler in every HTML app, so
  `useWidgetStyle` converts them itself (0.1 KiB), and the compiler makes no difference. Styles that
  Hydral never sees, those of plain elements, have React's types, which reject such numbers.
- **A popup's border joining lines of the page**: "I'm not sure it's a bug. Seems like it should happen if
  it would be a near-join in HTML too (with the lines lining up closely and the colors similar enough)".
  See S4.3 in tui-head.md. Lines "line up closely" if they are in the same cell, since the terminal
  places popups by whole cells.

## 2026-12-22: Hydra becomes Hydral

A search of trademark registers found that Saber Interactive registered HYDRA in the US in 2026 for
software development kits and tools in general, not only for games, and that other React component
libraries call themselves Hydra or Hydra UI. "I like hydra though. Maybe an off-by-one-letter name,
like... hydral?" No live US mark for software is exactly "Hydral". In TMview, the only registered one
whose goods include software is an electrical contractor's in Poland, which lists nearly everything.

- The packages, folders, CSS layers, app id, site and repositories take the new name:
  `@loyc/hydral`, `@loyc/hydral-html`, `hydral-head`, `net.loyc.hydral.demo`, hydral.loyc.net,
  loycnet/hydral. Entries above use the new names, except the one about `@holders/*` and quotes.
- The name is "Hydral" alone, not "Hydral UI".
- The creature on the homepage is still a hydra, so its code keeps the name: `hydra3d/`,
  `HydraScene`, `hydraState`, `HydraForm`.

## 2026-12-24: console output while the terminal head draws

> "yes, but what to do with it? It should be hookable or... re-hookable. We'll have a default
> behavior user can override. Maybe by default we hold a head of some length, which becomes a tail
> when head is full..."

So a session on the process's own stdout or stderr sends console calls to `TuiOptions.console`, a
`ConsoleSink`. See S6.6 in tui-head.md.

## 2026-12-24: one demo for every head

> "There shouldn't be a _separate_ "native demo". I want the demo to have a single set of main source
> files (viewmodel + UI) used by all versions; in fact I want the HTML version to have a [...]
> pushlike radio button selector just right of "Holders Demo" for choosing between HTML, MUI and 3D
> modes; this will keep the same view-model and thus the same state, just swapping out the head."
> "html-3d/demo would be great to reconcile with the main demo somehow." "But in the demo I wouldn't use
> html tags."

- `demo/src/` has the page and all its state. `demo/web/`, `demo/terminal/` and `demo/native/` only
  have what differs: themes, the 3D settings, entry points and build files. native/tsconfig.json
  checks the page without the DOM's types, so it cannot use HTML elements or props of one head.
- `initUi` can replace the head while an app runs if the app renders again with another `key`, since a
  widget is looked up when it renders. State in components is lost, so the demo's is in a model.
- The 3D demo's chat became the page's example of overlapping panes, and its settings an Expander.
- "Be on the lookout especially for edge-case handling in demo that we could be handling in the actual
  holders libraries": these moved into the packages:
  - Of overlapping panes, the covered one keeps its `minSize` visible, up to a third of the container
    (`computeOverlapSplit`); a phone could not show it at all.
  - An editor in another one's `atEnd`, such as a unit picker, has no visible frame of its own.
  - Closing the selected tab selects its neighbor (`closeTab`), unless `onClose` returns false.
  - `Stage3d` and `surface3d` compare options by content, so apps need no `useMemo` for them.

## 2026-12-25: partial heads, `composeHeads`, and behavior tests for every head

- **Partial heads** (`@loyc/hydral-html/partial-heads`): "P12 sounds good but rename sets to
  partial-heads. Doc comments on each export should explain by example". Each includes the widgets
  that it may need later, such as the search box of a `Select` whose list grows past 20 options, so
  the sign-up form takes 5 KiB more than with hand-picked widgets. There is no partial head of the
  date, time and color editors: importing one of those registers it (`setRegistryDefaults`), which
  would put it in the bundle of every app that uses partial heads. The manual lists what they need.
- **`composeHeads`** combines heads without installing them, and `initUi` uses it. So the `setUp`
  functions of an array of heads run after all of their widgets are in place.
- **`describeSharedBehavior`** runs the same scenarios against every head.
  Asked whether to "give every head the same behavioral contract tests": "agreed", and "Migrate the
  entire existing conformance suite now".
  `describeHeadConformance` keeps what needs a DOM.
- **No `useForm`**: "That `useForm` alternative looks compelling by itself to me, and I'd say we just
  need to communicate it rather than add `useForm`." The manual shows `useHeldState` for small forms
  and `holdTree` for nested ones. "I don't want to replicate too much of MobX", so it recommends
  MobX or Legend-State for complex nested state.
- **Several heads at once**: "Keep the fast global implementation as the default. Investigate an
  optional multi-head entry point that supplies context-dispatched registry components only to
  applications that explicitly request them": "sgtm". Not done yet.

## 2026-12-25: faster holders, and `runInAction` as an option

- **`holdTree`** was to be optimized "without ballooning code size" before deciding whether to drop
  `holdProps`. All nodes now share one proxy handler (`treeHandler`), and a node makes its child map,
  `get` and `set` only when they are used. **`holdProp` and `holdProps`** share one class, instead of
  making a class per call. In Node.js 24, with 20 properties of which all are read:

  | | Before | After |
  |---|---|---|
  | `holdTree`: make and read | 10.8 µs, 25 KB | 2.0 µs, 5.3 KB |
  | `holdProps`: make and read | 3.9 µs, 2.2 KB | 0.7 µs, 1.2 KB |
  | one `holdProp` | 2.4 µs, 1.4 KB | 0.01 µs, 32 bytes |

  A `PropHolder` has a field for each option that differs from its default, since "the requirement for
  holders itself" is "a substantial efficiency hit": a holder with one handler takes 40 bytes, and one
  with two, 48.
- **`runInAction`**: "why not just call it from holdTree without a `{ runInAction }` option?" So
  holders call that of the installed `ReactivityAdapter`. But "holdProp isn't necessarily used on a
  reactive property... how about an opt-out?" So `runInAction: false` is an option, which makes `set()`
  take 5 ns rather than 38 with MobX.
- **`reactivity.ts` is in the core, not in `react/`**: "`runInAction` isn't supposed to depend on React".
  What renders (`reactive`, `Observer`, `useComputed`) stays in `react/`, as does
  `simpleReactivityAdapter`, whose `observer` uses hooks.
- **`holdProp` and `holdProps` keep positional parameters**, and take a `HoldOptions` in place of the
  handler: "I intentionally turned down an options object argument for efficiency"; "Just _allow_ one".
- **`onChanging` and `onChanged`** replace a handler whose timing depended on `delayedWrite`. "It's not
  clear to me that one default is better than the other. You might be throwing something from the
  handler, or you might want to simply handle the fact that a new value was assigned (past tense)." So
  "we may as well have two args for onChanging and onChanged instead, or rather optionsOrOnChanging and
  onChanged".

## 2026-12-25: translations that apps opt out of

How do an app and a library use several libraries that have translations? An app had to list each
library's map: "this part is ugly, I wonder if libraries can/should independently install translations".

- **`addDefaultTranslations`**: "I'd like a design where if the user does not mention a library's
  translations, it gets all of them"; "I want opt-out not opt-in". A `t` per library
  (`makeLibraryT(map)`) could not be opted out of. The table is about 100 bytes per phrase in eight
  languages, after gzip.
- **`without-translations`** is the name of the entry point for opting out: "instead of bare I'd call it
  without-translations".
- **The user's language**: widgets now follow the browser's language even in an app that shows only
  English, unless it sets `language: 'en'`: "That seems fine".
- **Names of registry entries** that libraries add: "call it m.Gauge if its type is in some sense
  standardized so that another library might want to offer an equivalent; if users want something
  that can't be replaced they can import the widget from the library".

## 2026-12-25: `initUi` replaces heads, and what editors may ignore

- **Replacing or adding widgets**: users may want "incremental installation, eg a common idiom might be: a
  UI library (not app) that depends on hydral offers a bunch of widgets and when an app imports its main
  module, they thenceforth exist on `e/m/c/s`. I don't see how to allow that while `initUi` provides
  'complete, predictable configuration'". So there are two layers: `setRegistryDefaults` adds widgets that
  stay, and `initUi({ heads })` replaces all that earlier heads provided. "sgtm". A library cannot
  replace a head's widget by being imported; the app lists the library's head after its own.
- **An editor may ignore a prop only if the user can still see and store the same values.** An app may
  change the widget of an alias such as `e.Choice`, so every standard editor must honor the props that
  matter: a RadioGroup and a SegmentedControl have the "(None)" option too, and `e.String` takes neither
  `isPassword`, which a TextArea would show, nor `unit`. `searchable` and `hideValue` are hints.
  `test-kit/aliasScenarios.tsx` checks each standard editor of each alias in every head.
- **A Slider whose value is undefined has no thumb**, like a ColorBar without a color, and tells screen
  readers "(None)".
- **A × after the value of a Slider or a Stepper** stores `blank`, if the caller gave it, as Delete and
  Backspace do (`getClearing`). It is hidden while the value is blank, but keeps its room.
- **A Slider's value goes on the label's line** with `labelPlacement` `top` or `border`: "the value should
  be shown right-justified beside the label which normally has lots of unused space. (unconditionally,
  whether or not the X button for blank is present)". So a `Field` places the value
  (`FieldFrameProps.shownValue`). A Stepper's value stays beside its buttons.
- **Performance budgets** (`renderCounts.test.tsx`) "count operations rather than time them", with
  little code.
- **Size** (2026-12-25): the translations added 4 KiB to `htmlHead`: "a minor detail in the scheme of
  things, so I wonder if you can reduce its code size". Now they add 2.5 KiB: the date, time and color
  editors bring their own (`dateTranslations`, `colorTranslations`), since only the terminal head
  contains any of these editors, and phrases were shortened or merged. A phrase costs about 100 bytes, and a long sentence 600.
  Packing the table more tightly saves only 100 bytes, since gzip already removes the repetition.

## 2026-12-25: heads share the app's core, and libraries have default styles

- **Peer dependency**: the heads now list `@loyc/hydral` in `peerDependencies`, as the manual tells
  library authors to do. With `dependencies`, an app that upgraded only the core got two copies of it,
  of which `initUi` set up one.
- **`addDefaultStyles`**: a library could only call `m.installTheme`, and since the last theme wins, its
  styles could beat the app's. The 3D head had that problem: it installed its style sheet when it first
  rendered, after the app's themes. In the HTML head, it needs the style compiler (`htmlStyles`), about
  3 KiB, which apps with partial heads must add.
- **`installReactivityAdapter`** is `setReactivityAdapter` again, since like `setTranslators` it replaces
  what was set, while `installTheme` adds to it.

## 2026-12-25: letting apps support more HTML and CSS

"I think we should offer hooks (In the generic sense, not the react sense) so users can expand the set of
supported HTML tags, props and CSS features. That way a user's own agents could potentially support
third-party React components in Terminal and React Native." And: "Make sure not to complicate usage for
users who don't need customization". So these are functions that apps can call, and neither `initUi` nor
the heads have a setting for them:

- **`addTagConversions`** takes functions that return a component, rather than a component per tag, so that
  one function can also change the props of a tag that Hydral converts already.
- **`addStyleRewrites`** turns CSS into CSS that the engine has. Heads that render HTML ignore it.
- **`addNativeProperties`** turns other properties into React Native styles. "It's not obvious to me why we
  wouldn't just do P3 right away." It calls the core's `addStyleProperties`, which replaced the engine's
  option `extraProperties`, as no head offered that to apps.
- **Not covered:** the DOM, `calc()`, `@media`, more selectors, and new drawing in the terminal.

## 2026-12-26: naming conventions, `@loyc/hydral/impl` split, `ComponentExtras`, `selMode`, and `otherMinSize`

A systematic naming audit established predictable patterns (documented in
`manual/src/api-overview.md` and linked from the manual's API reference) and settled these
questions:

- **`Props` vs `Full*Props` and `*Extras` / `*OwnProps`:** Remove all 28 `Full*Props` types so
  `<Component>Props` always includes its head extras directly; inline `*OwnProps` types; group the
  53 flat `*Extras` interfaces into one `export namespace ComponentExtras` (`ComponentExtras.Button`,
  etc.), and rename `ExtraStyleProps` to `StyleExtras`.
  > "Regardless I prefer the editor pattern over the Full*Props pattern, so P1 ✓"
  > "P2 ✓ approved"
  > "Regardless I like the `namespace` idea"
  > "P3b ✓ let's inline these Own types."
- **`m.Field`, `FieldProps`, and `WidgetProps`:** Rename `m.Field` → `m.FieldEditorFrame`
  (`FieldEditorFrameProps`) and `WidgetProps` / `WidgetEvents` / `WidgetAccessibilityProps` →
  `ElementProps` / `ElementEventProps` / `ElementAccessibilityProps`. Consolidate `FieldProps` into
  `EditorProps` and derive `FieldEditorFrameProps` via `Pick<EditorProps<unknown>, ...>` (leaving
  `messages` on `EditorProps` only).
  > "I feel like FieldEditorFrame would be a good name for Field, and I would prefer FieldEditorProps over EditorFieldProps (over FieldProps). And of course FieldEditorFrameProps for FieldEditorFrame's props."
  > "Related: `WidgetProps` has a strange name in my opinion, since the props look like they would apply to any HTML element. Could we call them ElementProps?"
  > "After careful consideration, I think consolidation is better. `Pick` 6 in `FieldEditorFrameProps`"
- **Splitting head-author internals out of `@loyc/hydral/react`:** Create `@loyc/hydral/impl` for
  head-neutral `*Logic` hooks, layout/virtualization helpers, styling engine integration, and
  internal types (`nully`, `Optionalize`, `CoreStyleProps`, `ControlAria`, `UntypedEditorProps`).
  > "✓ agreed except I'm inclined to call it `@loyc/hydral/impl`, for implementers/implementations of hydral"
  > "P8 ✓ accepted, and I like `*Logic` as more memorable."
  > "keep `StyleProps` as-is. The mental mnemonic is that Props is shorter than Properties so has less stuff in it. I would like `CoreStyleProps` over `WidgetStyleProps`."
- **Text entry props, option bags, generic types, and `ReadOnlyHolder`:** Flip `TypedTextOptions` /
  `TextOptions` into base `TextEntryProps<T>` + derived `ParsedTextEntryProps<T>`. Rename
  `UiSettings` → `UiOptions` (keep `StageEngineConfig` because most fields are required),
  `HolderGet` → `ReadOnlyHolder`, `MessageBoxFn` / `JsxFunction` / `JsxDevFunction` /
  `CreateElementFunction` → `*Func`, `AdornmentPlace` → `AdornmentPlacement`, `TabInfo` → `TabItem`,
  `BoolEditorProps` → `BooleanEditorProps`, `ScrollerInfo` / `GridLayout` / `TuiSessionInfo` →
  `*ContextValue`, `parseTyped*` → `parse*Input`, `WindowArea` → `PointOrRect`, `AnchorRect` →
  `EdgeRect`, `DrawingMatrix` → `Matrix2D`, `TrianglePointing` / `PointerDirection` → `Direction`,
  and move `installTheme` off `m` onto `Head.installTheme` + top-level `installTheme()`. Keep
  `GenericEditors` (renaming `aliases.ts` → `genericEditors.ts` and `/components/aliases` →
  `/components/generic`). Use `PascalCase` for true value/preset constants (`ColorBlindPresets`,
  `MsPerMinute`, `LightingPresets`, etc.), keeping registries, heads, adapters, codecs, sheets, and
  translation maps `camelCase`.
  > "Rename UiSettings => UiOptions ✓."
  > "go with TextEntryProps and ParsedTextEntryProps, I guess"
  > "OK use GenericEditors with `/components/aliases` → "/components/generic" I guess, and use `ReadOnlyHolder`."
  > "I'd like `parseNumericInput`, `parseDateInput` etc."
  > "I would prefer PascalCase for constants and definitely not camelCase."
- **`SplitPaneSide.minSizeLT` → `otherMinSize`:** `minSizeLT` always constrained pane 0 even when
  placed on `left` or `top`, leaving no way to constrain pane 1. Replaced with symmetric
  `otherMinSize` (the minimum size of the opposite pane).
  > "Ahh, an agent didn't understand me. P18 OK use `otherMinSize`"
- **`ListBox` selection mode (`selMode`):** Replace `multiple` + `toggleOnClick` with
  `selMode?: 'single' | 'multi' | 'invertCtrl' | 'none'` (`SelectionMode`).
  > "✓ I prefer selMode." / "P19: OK I like 'none', let's do that"
- **Forwarded child props & boolean props:** Keep `SplitPaneProps.inSeparator` (`in<Child>` is the
  pattern for forwarded child props) and `TextBoxProps.isPassword` (noun-stem boolean props keep `is`).
  > "If there are other props that forward child props, I want to use the `in` prefix on those."
  > "a prop called password seems to me like it should contain a password."

## 2026-12-28: `render`, custom heads, and services of the platform

- **Why `render`.** Hydral is not headless: its widgets are complete and styled. On what a style sheet
  cannot do: "How can we fix that? I'd prefer not to add a whole new head for headless HTML." A
  function `htmlRender` of the HTML heads would have tied apps to them, so the prop is the same in
  every head and gets pieces that are widgets of that head: "Your function will often contain HTML
  tags, which would fail in React Native. Not necessarily: (1) we offer a JSX engine the user could
  use (2) the user could use our components". It is "Hydral's primary answer to headless components,
  as I'm inclined to do".
- **What `render` gets.** The pieces are the finished elements, not props to spread on elements of
  one's own, since such props would differ by platform. Besides the pieces, it gets only what the
  arrangement can depend on: `fraction` in a Slider, for a fill, and `isChosen(index)` in the choice
  editors, to highlight something beside an option. The value itself is not passed, since the app has its
  holder. The options are one array, not a function per option, so that they keep their keys and roles.
  Joined buttons (SegmentedControl, ToggleButtons) become separate ones, because the heads round
  the corners of the first and the last, and with `render` nobody knows which those are.
  `CheckBox`, `Switch` and the text boxes have no `render`, since they have a single piece.
- **Two custom heads**, to show this off: "Show this off on the homepage and in the manual using a sixth
  "Custom" panel." On the homepage, columns with vertical widgets and an axe for a button; in the
  manual, "more _squareness_", in `demo/blocks/`, which the page "Building heads" tours. The homepage's
  turns its controls with `writing-mode`, not `rotate` as first suggested, since a rotated element
  keeps the room of the unrotated one. The homepage's other panel (`HeadShow`) keeps five heads, since
  its layout needs widgets of the same size in every head.
- **A form with two columns in one head only.** The shared code gives the form a class name, and the
  custom head's theme for the demo makes that class a grid. So no head-neutral widget needed a prop
  for it.
- **Custom heads on a page with others.** Each head's bundle has its own core, but themes are CSS,
  which applies to the page. The first version of the two heads restyled each other's widgets. So
  their widgets have a class of their own, which every rule of their style sheets needs.
- **`Head.setUp` can return a function** that `initUi` calls when other heads replace this one, for the
  theme of a custom head, which would otherwise stay when the demo switches to the HTML head.
- **`os-services.ts`.** "Browser services vary by platform though―how can we support them all?" What
  needs no platform (`delay`, `withTimeout`, `containsPoint`) is a plain function. What a global
  tells, if there is one, has a fallback (`isMacLike`, `isValidColor`). The clipboard comes from the
  head, through the hook `useClipboard()`, since only the head knows the platform. There were also
  functions such as `copyToClipboard` at first, but in a terminal process with several sessions they
  could not know whose clipboard was meant: "I guess you should remove the new global funcs then to
  encourage the hook".
