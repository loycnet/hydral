# Cross-Head Styling

Hydra styles widgets in every head with one TypeScript-checked style language defined in
`@loyc/hydra/css`.

- Browser heads (`@loyc/hydra-html`, and the experimental `@loyc/hydra-html-3d`) compile the
  default style sheet and installed themes into native CSS `@layer` rules, so web bundles never
  include `StyleEngine`.
- `@loyc/hydra-html-mui` styles its Material UI widgets through MUI's `ThemeProvider` while
  keeping Hydra's CSS rules for the structural widgets it inherits from `htmlStructureHead`.
- Non-browser heads (`@loyc/hydra-native`, `@loyc/hydra-tui`) evaluate the same style sheets with
  `StyleEngine` and convert the computed properties into React Native `ViewStyle` / `TextStyle`
  objects or terminal cell attributes.

## Installing a theme

Call `installTheme(sheet)` from the active head (`@loyc/hydra-html`, `@loyc/hydra-native`, or
`@loyc/hydra-tui`). It returns a cleanup function that removes the theme.

```tsx
import { installTheme } from '@loyc/hydra-html'; // same API in @loyc/hydra-native and @loyc/hydra-tui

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

## Style language highlights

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
- **`extends`:** share rules or mixins between selectors without repeating declarations.
- **Cascade layers:** each `installTheme()` call creates a new cascade layer that beats the head's
  `defaultSheet` and all earlier themes regardless of selector specificity. A widget's own `style`
  prop always beats all themes.

## Inline widget styles

A widget's `style` prop accepts flat properties as well as nested rules targeting its own states or
parts:

```tsx
import { m } from '@loyc/hydra/react';

<m.Button style={{ paddingInline: 16, '&:hover': { opacity: 0.85 } }}>
  Save
</m.Button>
```

On HTML heads, flat properties become inline styles and nested rules compile once into a generated
class. On native and TUI heads, `StyleEngine` resolves both against the widget's live state.

## Further reading

See [docs/design/css-engine.md](design/css-engine.md) for the full selector syntax, supported CSS
properties, shorthands, and `StyleEngine` architecture.
