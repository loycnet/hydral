# The CSS engine (`@loyc/hydral/css`)

Widgets are styled with CSS-like style objects in every head. The HTML head can hand those styles
to the browser, but a head that renders some other way (canvas, WebGL, native widgets) needs
something to decide which rules apply to each node and what the resulting values are. That is
`StyleEngine`. It is a separate entry point, so that apps using only HTML heads never load it.

```ts
import { StyleEngine } from '@loyc/hydral/css';

const engine = new StyleEngine([headDefaults, theme], { viewport: { width, height }, onWarning: console.warn });
const style = engine.computeStyle(node, parentStyle); // style.width, style.color, ...
```

The engine compiles style sheets when constructed and caches each node's style object. Treat style
objects as immutable: pass a new `style` object when its declarations change, and
construct a new engine when style sheets change. Updating `engine.viewport` takes effect on the next
`computeStyle()` call.

Pass the original computed parent style as `parentStyle`. The engine stores custom-property,
root-font and unitless-line-height inheritance metadata outside the returned properties; copying
or serializing the style loses that metadata.

A head describes each widget or part of a widget as a `StyledNode`: its `type` (`TextBox`), its
`part` name within its widget (`adornment`), its `classes`, its `states` (`hover`, `focus`,
`invalid`...), its own `style`, and its `parent`.

Heads that render with a browser do not need the engine: `compileStyleSheets()` and
`compileNodeStyle()`, also in `@loyc/hydral/css`, turn style sheets and node styles into CSS
whose cascade matches the engine's (see `compile.ts` and widgets.md). The HTML head compiles its own
style sheet in advance (`npm run css -w @loyc/hydral-html` writes `css/defaultCss.ts` from `css/defaults.ts`), in one
chunk per widget, so that apps bundle only the CSS of their widgets. Each chunk has a number, which
fixes the order of the chunks on the page whichever widget renders first. Themes and nested styles
are compiled in the browser by code that apps can leave out (`htmlStyles` in `themes.ts`). When a
theme extends a name of the head, `extendCss` changes the selectors of the head's CSS.

Libraries add styles of their own widgets with `addDefaultStyles`. The core keeps them
(`defaultStyles.ts`), since a library knows neither the head nor whether `initUi` has run. Every head
puts them between its own style sheet and the themes, and `watchStyleAdditions` tells it when a
library that loads later adds more.

Apps teach the engine more CSS with `addStyleRewrites` (`rewrites.ts`), which turns a declaration into others
before the engine validates it (in `makeDeclarations`), so a rewritten declaration keeps its place in the
cascade. Rewrites are global rather than an option of the engine, since heads create the engines. They
get values before `var()` substitution, and cannot add kinds of values, such as `calc()`.

## The style language

- **Properties** use React's camelCase names. In properties that take lengths, a number means
  pixels; elsewhere it is a plain number (`opacity: 0.5`, `lineHeight: 1.5`).
- **Selectors** are made of types (`TextBox`, capitalized), parts (`icon`, lowercase), classes
  (`.big`), states (`:hover`, `:not(:disabled)`), `*` and `&`, joined by spaces (descendant) or
  `>` (child). Commas separate selectors in keys. Parts match like CSS descendants, so
  `'&:focus item'` means the `item` parts inside the node while it has focus.
- **Nesting** works as in Sass: a key whose value is an object is a nested rule, and `&` stands for
  the enclosing selector, so `'& icon'` means the `icon` parts inside it. In a node's own style, `&`
  means the node. TypeScript requires every nested key to contain `&`, which lets it reject
  misspelled property names (`colr`); at run time, a key without `&` still means a descendant.
- **`extends`** lists names and mixins. A name (`'.button'` or `'TextBox'`) makes everything that
  matches the rule also count as having that class or type, so all of that name's rules apply,
  including nested ones and ones from later style sheets, as with Sass's `@extend`. Names work only
  in a rule for a single class or type, or at the top of a node's own style. Cycles are errors. A
  mixin (a style object) is copied in before the rule's own properties.
- **The cascade:** a later style sheet beats an earlier one regardless of specificity, like CSS
  `@layer`, and a node's own style beats all style sheets. Within a layer, higher specificity wins
  (one point per type, part, class, state or `&`), then later source order. Node styles are ordered
  from ancestors to descendants; at equal specificity, the nearer owner's rule wins.
- **Inheritance:** text properties (`color`, `font*`, `lineHeight`, `textAlign`...) and custom
  properties inherit. `inherit`, `initial` and `unset` work on every property.
- **Custom properties** (`--accent`) work with `var(--accent)` and `var(--accent, fallback)`,
  including inside shorthands. Custom properties in a `var()` cycle become invalid, including
  cycles through unused fallbacks. Referencing an invalid variable uses the reference's fallback.
- **Lengths:** `px`, `%`, `em`, `rem`, `vw`, `vh`, `dvw` and `dvh` (the last two equal `vw` and `vh`
  outside browsers). `min()`, `max()` and `clamp()` work in any length property when their
  arguments are all percentages or all absolute. In `width` and `height` they may also mix the two:
  `width: 'min(100%, 600px)'` computes to `width: '100%'` plus `maxWidth: 600`.
- **Colors:** # codes, `rgb()`, `rgba()`, `hsl()`, `hsla()` (with commas or spaces),
  `color-mix(in srgb, ...)`, `transparent`, `black`, `white` and `currentColor`. The other named colors
  take 1.3 KiB, so they are in a module of their own, which registers them when an app imports it:
  `import '@loyc/hydral/css/namedColors'`. A computed color is a number 0xTTRRGGBB whose top byte is
  transparency (0 is opaque), as in the color editors (`src/all-purpose/colors.ts`). Since other computed values
  are numbers too, `isColorProperty(name)` tells which properties hold colors. A style object can use
  such numbers in properties whose names end in `color`; `formatIfColor` turns them into # codes in the
  engine, in the compiler and, since inline styles use neither, in the HTML head's `useWidgetStyle`.
- **Shorthands:** `margin`, `padding`, `inset`, `gap`, `flex`, `flexFlow`, `border`, `borderTop`
  and the other sides, `borderWidth`, `borderStyle`, `borderColor`, `borderRadius` and
  `textDecoration`.
- **Initial values** follow Yoga, React Native's flexbox engine, where CSS's own initial values make
  layout fragile: every node is a column flexbox with `position: relative`, `flexShrink: 0` and no
  minimum size. The HTML head must apply the same defaults so that both behave alike.
- **`display`** is `flex` (the initial value), `block`, `grid` or `none`. Heads without CSS blocks lay out
  a block as a column whose children stretch, ignoring its flex container properties, and flow
  the text among its children as one paragraph (see widgets.md).
- **Grids** take `gridTemplateColumns` and, on cells, `gridColumn: 'span N'` (grid.ts), in a
  subset of CSS's syntax: lengths, `Nfr`, `auto`, `minmax()` and `repeat()`. In the style
  language, `1fr` means CSS's `minmax(0, 1fr)`, so `compileStyleSheets` writes it that way: in
  CSS, an fr column cannot get narrower than its longest word. Heads without CSS grids size the
  columns with `computeGridColumns` (see widgets.md).
- **Errors** do not throw (except an `extends` cycle). An invalid value is skipped and reported to
  `onWarning`, as browsers skip invalid CSS. A value that becomes invalid after `var()` substitution
  acts as `unset`, without revealing earlier declarations; an invalid shorthand unsets all its
  longhands. An invalid selector invalidates its entire comma-separated rule. Unknown properties
  are reported but passed through as text. Heads and apps declare extra properties twice: at run
  time with `addStyleProperties` (`addNativeProperties` in the React Native head, which also turns
  them into React Native styles), and for TypeScript by augmenting the `StyleExtras` interface
  of `@loyc/hydral/css`.

Not supported yet: `@media`, `@container`, `calc()`, `@keyframes`, sibling combinators, `:has()`,
attribute selectors and `!important`. Shadows, transforms and filters pass through as text, with
`var()` resolved, for heads to interpret.

The value parser does not implement CSS escapes, comments or token boundaries across variable
substitutions. Store complete values, such as `'--size': '10px'` with `width: 'var(--size)'`, rather
than appending a unit with `width: 'var(--number)px'`. Malformed `var()` syntax may also become
invalid after cascading instead of being rejected before cascading, so avoid relying on earlier
declarations behind a malformed variable reference.

## Transitions

The style language has CSS's `transition`, so that style sheets animate widgets in every head and widgets
have no animation code. Each head runs transitions where it applies styles to a node:

- **Browser heads** leave it to the browser. `compileRule` (compile.ts) follows each rule that has a
  `transition` by one that turns it off with `prefers-reduced-motion`.
- **The other heads** share transitions.ts, whose functions are pure: `startTransitions` compares a node's old
  and new styles, and `getTransitionValues` mixes their values at a given time. They cannot run in
  `makeEngineStyler`, although every style passes through it, because widgets that look alike share one
  `StyledPart`, and would then all move together.
- **The terminal head** gives `HostNode.style` other values while a transition runs (`TransitionRunner` in
  `src/host/transitions.ts`), and lays out and paints every 60 ms, without React.
- **The React Native head** has its own `View`, `Text` and `Pressable` (`src/basics/animatable.tsx`). The native
  driver of `Animated` runs the transitions of the properties that it supports. It gets samples of the values from
  `getTransitionValues`, since `Animated` eases and mixes differently, and takes transforms only as arrays. For other
  properties, the node renders again on each frame, which also works for CSS text such as shadows and for text, whose
  color is part of its paragraph's layout. An element without a `transition` when it mounts renders React Native's own
  component, so that most elements pay only for looking.
  - Once the driver has changed `opacity` or `transform` of an element, React Native ignores what React renders for
    them, until the element unmounts. So the driver makes all later changes of the two, even those without a
    transition (`heldProperties`). Tests in jsdom cannot show this; it was found on the Android emulator, by changing
    `opacity` alone, and then together with `width`.

The Switch moves its thumb with a part `space` before it, whose `flexGrow` goes from 0 to 1. A `translateX` could run
on React Native's native driver, but would be wrong in themes with other sizes, and in right-to-left text.

## Decisions (2026-12-16)

> Is `'&:focus item'` the `item` parts inside a focused node, and is it right that parts match as
> ordinary descendants? (D2)
>
> "yes"
>
> Not in version 1: `@media`, `@container`, `calc()` and transitions; parsing shadows, transforms,
> gradients and filters; sibling combinators, `:has()`, attribute selectors and `!important`. (D3)
>
> "yes"
>
> Should `@media`/`@container` and `calc()` be required of every head, or optional?
>
> "mostly optional, except we may need a way to limit widgets so they can enlarge with their
> containers without getting too big (I've often used min(), never max()). Probably best/easiest
> not to support all the CSS units either?"
>
> "actually... I most often use min(_, 100dvw) or min(_, 100dvh) (and vw and vh before I knew about
> dvw/h)"

Hence `min()`, `max()` and `clamp()`, and the unit list above.

## Decisions (2026-12-28)

> "I assume we don't support animation in React Native, but like, I think we should. Can you think of a way to make
> animations work across html-based heads and React Native and maybe even TUI without bloating up the codebase very
> much?"
>
> P1: `transition` in the style language, with shared code to parse it and mix values. P2: browsers run it
> themselves. P3: the terminal head repaints on a timer. P4: the React Native head wraps `View`, `Text` and
> `Pressable`, and uses `Animated`. P5 (later): a hook that keeps closing widgets mounted while they fade out.
> Animate only `Switch` and `CheckBox` at first; leave out `@keyframes`, springs and gestures.
>
> "I'd like you to do p1..p4 end to end"
