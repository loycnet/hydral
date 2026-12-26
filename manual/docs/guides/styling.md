# Cross-Head Styling

Hydral styles widgets in every head with one TypeScript-checked style language defined in
`@loyc/hydral/css`.

- Browser heads (`@loyc/hydral-html`, and the experimental `@loyc/hydral-html-3d`) come with their
  default style sheet compiled to CSS, and compile themes to CSS in the browser, so web bundles
  never include `StyleEngine`.
- `@loyc/hydral-html-mui` styles its Material UI widgets through MUI's `ThemeProvider` while
  keeping Hydral's CSS rules for the structural widgets it inherits from `htmlStructureHead`.
- Non-browser heads (`@loyc/hydral-native`, `@loyc/hydral-tui`) evaluate the same style sheets with
  `StyleEngine` and convert the computed properties into React Native `ViewStyle` / `TextStyle`
  objects or terminal cell attributes.

## Installing a theme

After `initUi`, call `installTheme(sheet)` from `@loyc/hydral/react`, which forwards to the active
head. It returns a function that removes the theme. Browser heads restyle the page at once; the
others restyle each widget when it next renders, so install themes before you render the app.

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

Each head also exports `installTheme` itself (e.g. from `@loyc/hydral-tui`), for a theme that suits
only that head.

## Styling the HTML head with plain CSS

The rules of the HTML head are in a cascade layer, so the CSS files of your app beat them, whatever
their specificity. The class of a widget is its name after `h-`, and so is that of a part:

```css
:root { --h-accent: #0a66c2; }
.h-Button:hover { opacity: 0.9; }
.h-TextBox .h-label { font-weight: bold; }
```

An app that styles its widgets only so, and with flat `style` props, can leave the style compiler
out of its bundle: see [Minimizing bundle size](../minimizing-bundle-size.mdx#leaving-out-the-style-compiler).

## Style language highlights

- **Colors:** write # codes (`'#ff8000'`), `rgb()`, `hsl()` or `color-mix(in srgb, ...)`. The React
  Native and terminal heads know only `black`, `white` and `transparent` by name, unless the app
  imports the rest of CSS's named colors: `import '@loyc/hydral/css/namedColors';`. In a property whose
  name ends in `color`, a number 0xTTRRGGBB also works, as in the color editors: `borderColor: 0xff8000`
  is opaque, since the top byte is transparency. That is so in every widget's `style`, with or without the
  style compiler, but not in the styles of plain elements (`<div style={...}>`, or `htmlDiv` and the like),
  which React handles.
- **CamelCase properties:** properties use React's camelCase names (`backgroundColor`,
  `borderRadius`, `paddingInline`), so TypeScript flags typos at compile time.
- **Widget, part, class, and state selectors:** selectors target widget types (`TextBox`, `Button`),
  internal parts (`label`, `frame`, `input`), classes (`.primary`), and states (`:hover`, `:focus`,
  `:invalid`, `:disabled`, `:read-only`).
- **Sass-like nesting (`&`):** nest state, descendant, and part rules inside a widget rule or inside
  a widget's own `style` prop.
- **Custom properties (`--h-*`):** define variables on `'*'` or any container and read them with
  `var(--h-accent)`. For example, `--h-icon-faint` controls the opacity of two-tone icons in
  `m.Icon`.
- **`extends`:** share rules or mixins between selectors without repeating declarations. (In the HTML
  head, an app that gives `initUi` its own choice of widgets gets a widget's rules when that widget
  first renders, so a style can extend only widgets that have rendered.)
- **Cascade layers:** each `installTheme()` call creates a new cascade layer that beats the default
  styles of the head and of [libraries](library-author-guidelines.md#styles) and all earlier themes regardless of selector specificity. A widget's own `style`
  prop always beats all themes.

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

On HTML heads, flat properties become inline styles and nested rules compile once into a generated
class. On native and TUI heads, `StyleEngine` resolves both against the widget's live state.

## Further reading

See [docs/design/css-engine.md](https://github.com/loycnet/hydral/blob/master/docs/design/css-engine.md) for the full selector syntax, supported CSS
properties, shorthands, and `StyleEngine` architecture.
