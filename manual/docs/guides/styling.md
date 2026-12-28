# Cross-Head Styling

You can style widgets in every head with one style language, which resembles CSS and which TypeScript checks. Choose
where to put your styles:

- **To restyle the whole app, in any head**, [install a theme](#installing-a-theme).
- **To style one widget**, use its [`style` prop](#inline-widget-styles).
- **If your app only uses the HTML head**, you can write [plain CSS files](#styling-the-html-head-with-plain-css)
  instead.
- **In the MUI head**, use MUI's `ThemeProvider` to restyle the widgets that are made of Material UI components, such as
  buttons and editors. Use Hydral themes for the others, such as `c.Grid` and `m.Span`.

## Installing a theme

Call `installTheme(sheet)` from `@loyc/hydral/react` after `initUi`, and before you render the app. (If
you call it later, browser heads restyle the page at once, but the others restyle each widget only
when it next renders.) To remove the theme, call the function that `installTheme` returns.

```tsx
import { installTheme } from '@loyc/hydral/react';

const removeTheme = installTheme({
  '*': {
    '--h-accent': '#0a66c2',
    '--h-label-width': '11em',
  },
  Button: {
    borderRadius: 6,
    '&:hover': { opacity: 0.9 },
  },
  TextBox: {
    '&:invalid frame': { borderColor: 'var(--h-error)' },
  },
});
```

If a theme suits only one head, call the `installTheme` that this head exports (e.g. from
`@loyc/hydral-tui`) instead.

## Styling the HTML head with plain CSS

In your CSS files, select a widget or a part of one by the class `h-` plus its name. Your rules beat those
of the HTML head whatever their specificity, because the head's rules are in a cascade layer:

```css
:root { --h-accent: #0a66c2; }
.h-Button:hover { opacity: 0.9; }
.h-TextBox .h-label { font-weight: bold; }
```

If you style widgets only this way and with flat `style` props, you can leave the style compiler
out of your bundle: see [Minimizing bundle size](../minimizing-bundle-size.mdx#leaving-out-the-style-compiler).

## Style language highlights

- **Colors:** write # codes (`'#ff8000'`), `rgb()`, `hsl()` or `color-mix(in srgb, ...)`. To use CSS's named
  colors in the React Native and terminal heads, import them with
  `import '@loyc/hydral/css/namedColors';`. Without it, these heads know only `black`, `white` and
  `transparent`.
- **Colors as numbers:** in a property whose name ends in `color`, you can also write a number 0xTTRRGGBB, as in
  the color editors. The top byte is transparency, so `borderColor: 0xff8000` is opaque. Don't write numbers in
  the styles of plain elements (`<div style={...}>`, or `htmlDiv` and the like), which React handles.
- **Properties:** write their names in camelCase, as in React (`backgroundColor`, `borderRadius`,
  `paddingInline`). TypeScript flags typos.
- **Selectors:** select widgets by type (`TextBox`, `Button`), by class (`.primary`) and by state (`:hover`,
  `:focus`, `:invalid`, `:disabled`, `:read-only`), and the parts inside them by name (`label`, `frame`, `input`).
- **Sass-like nesting (`&`):** nest state, descendant, and part rules inside a widget rule or inside
  a widget's own `style` prop.
- **Custom properties (`--h-*`):** define variables on `'*'` or any container and read them with
  `var(--h-accent)`. For example, `--h-icon-faint` controls the opacity of two-tone icons in
  `m.Icon`.
- **`extends`:** share rules or mixins between selectors without repeating declarations. (If you use the HTML
  head and [pick your own widgets](../minimizing-bundle-size.mdx#bundling-only-the-widgets-you-use), extend only
  widgets that have rendered, since a widget's rules are added when it first renders.)
- **Priority:** install the theme that should win last. A theme beats earlier themes and all default styles,
  including those of libraries, whatever the specificity of their selectors. A widget's own `style` prop beats all
  themes.

## Animating changes of style

CSS's `transition` property works in every head. List the properties to animate, by their CSS names, with a duration
and, if you like, an easing and a delay:

```tsx demo
const wide = useHeldState(false);
return (
  <c.FlexCol>
    <e.Switch label="Wide" value={wide}/>
    <c.Div style={{
      height: 20, width: wide.get() ? 200 : 40, backgroundColor: wide.get() ? '#ff8000' : '#0080ff',
      transition: 'width 300ms, background-color 300ms ease-out',
    }}/>
  </c.FlexCol>
);
```

- **Give `transition` to the element from the start**, not only in a state such as `'&:hover'`. The React Native head
  ignores it on an element that did not have it at first.
- **Animate `opacity`, `transform`, `border-radius` and the colors of backgrounds and borders where you can.** In
  React Native, these stay smooth while JavaScript is busy (except on text). Other properties render the element again
  on each frame.
- **In React Native, animate a `transform` only between lists of the same single-axis functions** (`translateX`,
  `scale`, `rotate`...) in pixels, degrees or plain numbers. After such a transition, a `transform` with percentages or
  `matrix()` has no effect on that element.
- **Text color changes gradually only in the element with the `transition`** and the bare text in it. In the React
  Native and terminal heads, widgets inside it take their new color at once.
- **The terminal head draws about 16 frames per second**, and moves and resizes things by whole characters. With 16
  colors, it does not animate. Turn animation off with the `animate` option of `renderTui`.
- **Users who ask their system for less motion get none**, except from a flat `style` prop in browser heads; put the
  `transition` in a theme there. A terminal cannot tell what its user prefers.
- **Define keyframe animations in external CSS for browser heads.** Hydral style sheets do not accept `@keyframes`.
  Closing widgets, such as `m.Modal`, disappear at once.

## Adding CSS properties

The React Native and terminal heads ignore CSS that `StyleEngine` lacks, with a warning in the console. To teach them
more, rewrite it as CSS that they know, with `addStyleRewrites`, or in React
Native, turn it into React Native styles with `addNativeProperties`; see
[Supporting more HTML and CSS](../third-party-components.mdx#css).

## Inline widget styles

A widget's `style` prop accepts flat properties as well as nested rules targeting its own states or
parts:

```tsx
import { m } from '@loyc/hydral/react';

<m.Button style={{ paddingInline: 16, '&:hover': { opacity: 0.85 } }}>
  Save
</m.Button>
```

## Further reading

See [docs/design/css-engine.md](https://github.com/loycnet/hydral/blob/master/docs/design/css-engine.md) for the full selector syntax, supported CSS
properties, shorthands, and `StyleEngine` architecture.
