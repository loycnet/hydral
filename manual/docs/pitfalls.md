---
title: Pitfalls
---

# Pitfalls

Most pitfalls arise when targeting `@loyc/hydral-native`, which has no browser DOM underneath:

- **Don't render HTML elements in `@loyc/hydral-native`.** Any `<span>`, `<div>`, or `<b>` (including from
  third-party packages) throws a missing view-config error. Use Hydral widgets (`m.Span`,
  `m.Heading`, `c.Div`, `c.Grid`) or `@loyc/hydral/jsx`, and wrap DOM-only features in
  `<c.Html fallback={...}>` (see [Head-neutral UI](guides/head-neutral.md)). Some third-party
  components can be translated without changing them: see
  [Third-party components](third-party-components.mdx).
- **Don't return a bare string from a component in `@loyc/hydral-native`.** Return
  `<m.Span>Hi</m.Span>` instead, or render the component inside an `m.Span`. (Containers wrap the strings that
  you put directly in them, but not strings that child components return.)
- **Put flowing text in a `<c.Div>`, not in a `c.FlexRow` or `c.FlexCol`**, where
  `a <m.Span>b</m.Span> c` makes three separate items, in every head. In native, also put the `m.Span`s directly
  in the `c.Div` (fragments and arrays are fine): text inside a component of your own does not join the paragraph.
- **Avoid CSS that `@loyc/hydral-native` lacks:** floats, margin collapsing, `display: 'inline'` (use
  `m.Span`), line clamping, and `@media`.
- **To shorten text with an ellipsis in `@loyc/hydral-native`**, set both `whiteSpace: 'nowrap'` and
  `textOverflow: 'ellipsis'` on the outermost text or block container. A nested `m.Span` cannot be shortened
  by itself.
- **Don't change `flexBasis` after mount in React Native.** On Android, the element may keep its size
  (observed in RN 0.89). Animate or update `width` / `height` instead.
- **Make borders 2px wide for `@loyc/hydral-tui`.** It draws a 1px border as the same characters, but in a fainter
  color. Borders of 3px or more are heavy lines (`━`), with their full color from 5px.
- **To support hardware keyboards on Android**, turn on React Native's experimental `enableKeyEvents` flag.
  Without it, `Menu`, `Tabs` and other widgets get no `onKeyDown` events, and `e.ComboBox` gets only the keys of
  the soft keyboard.
- **Install exactly the version of React that your version of React Native requires** (e.g. React 19.3.0 for
  RN 0.89), or the app fails at startup.
