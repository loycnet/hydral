---
title: Pitfalls
---

# Pitfalls

Most pitfalls arise when targeting `@loyc/hydral-native`, which has no browser DOM underneath:

- **Raw HTML elements crash `@loyc/hydral-native`.** Any `<span>`, `<div>`, or `<b>` (including from
  third-party packages) throws a missing view-config error. Use Hydral widgets (`m.Span`,
  `m.Heading`, `c.Div`, `c.Grid`) or `@loyc/hydral/jsx`, and wrap DOM-only features in
  `<c.Html fallback={...}>` (see [Head-neutral UI](guides/head-neutral.md)). Some third-party
  components can be translated without changing them: see
  [Third-party components](third-party-components.mdx).
- **A component returning a bare string needs a text ancestor in `@loyc/hydral-native`.** Containers
  wrap direct string children, not strings returned by child components — return `<m.Span>Hi</m.Span>`
  or render inside `m.Span`.
- **Inline text in flex containers does not merge into one paragraph.** In `c.FlexRow` or
  `c.FlexCol`, `a <m.Span>b</m.Span> c` produces three flex items in every head. Use `<c.Div>`
  (or `display: 'block'`) for flowing text; native joins direct `m.Span` / `<Text>` children
  (including fragments and arrays), not text hidden behind a custom wrapper component.
- **Unsupported CSS in `@loyc/hydral-native`:** floats, margin collapsing, `display: 'inline'` (use
  `m.Span`), line clamping, and `@media`. Ellipses require both `whiteSpace: 'nowrap'` and
  `textOverflow: 'ellipsis'` on the outermost text or block container; nested `m.Span`s cannot
  truncate independently.
- **Changing `flexBasis` after mount may not resize on Android React Native** (observed in RN
  0.89): animate or update `width` / `height` instead, as `c.SplitPane` does.
- **Hardware keys on Android:** keyboard navigation (`onKeyDown` in `Menu`, `Tabs`, etc.) requires
  React Native's experimental `enableKeyEvents` flag on Android; `e.ComboBox` otherwise receives
  only soft-keyboard keys.
- **React and React Native versions must match exactly** (e.g. React 19.3.0 for RN 0.89), or the
  app fails at startup.
