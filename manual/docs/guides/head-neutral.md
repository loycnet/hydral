# Writing Head-Neutral UI

Hydral components run on HTML, Material UI, React Native, and text terminals because they render
through the `e`, `c`, `m`, and `s` widget registries instead of raw DOM tags. Non-HTML heads such
as `@loyc/hydral-native` and `@loyc/hydral-tui` cannot render HTML elements (`<span>`, `<div>`, `<b>`,
`<table>`, etc.).

## Core head-neutral widgets

Replace raw HTML layout and text elements with Hydral widgets:

| Instead of HTML | Use in Hydral | Notes |
|---|---|---|
| `<span>`, `<b>`, `<i>`, `<code>` | `<m.Span>`, `<m.Span class="b">` | On HTML heads, `<m.Span class="b">` renders as `<b>`; on native and TUI it applies bold styling. |
| `<h1>` … `<h6>` | `<m.Heading level={1}>` … `<m.Heading level={6}>` | Heads add class `h1` … `h6` and appropriate accessibility roles. |
| `<div>`, `<p>` | `<c.Div>`, `<c.Div class="p">` | `display: block` container so inline children (`m.Span` and strings) flow as paragraphs. |
| Flex rows / columns | `<c.FlexRow>`, `<c.FlexCol>` | Accept `gap`, `alignItems`, `justifyContent`, etc. |
| `<table>`, `<tr>` | `<c.Grid>`, `<c.GridRow>` | Column layout in every head; see Grids below. |
| `<a href>`, `<img>`, `<progress>` | `<m.Link>`, `<m.Image>`, `<m.ProgressBar>` | Portable link, image, and progress widgets. |

## Grids (`c.Grid` and `c.GridRow`)

`c.Grid` arranges children in columns (like CSS Grid) in every head, standing in for HTML's
`<table>`:

- Pass column tracks via the `columns` prop (shorthand for `style.gridTemplateColumns`), such as
  `columns="120px 1fr auto"`. Without `columns`, `c.Grid` creates as many `auto` columns as its
  widest `c.GridRow`.
- Direct children are placed sequentially across columns; set `style={{ gridColumn: 'span 2' }}`
  on a cell to span multiple columns.
- If a component renders the rows, give the grid `rowsOnly` and `columns`: by default, a component
  other than `c.GridRow` is a cell, and the grid cannot count the columns of rows that it cannot see.
- Wrap a row's cells in `<c.GridRow>` when you want row-level styling (background, borders,
  padding, or click handlers) or explicit row boundaries.

```tsx
import { c, m } from '@loyc/hydral/react';

function SpecTable() {
  return (
    <c.Grid columns="120px 1fr">
      <c.GridRow style={{ fontWeight: 'bold' }}>
        <m.Span>Property</m.Span>
        <m.Span>Value</m.Span>
      </c.GridRow>
      <c.GridRow>
        <m.Span>Volume</m.Span>
        <m.Span>1,500 L</m.Span>
      </c.GridRow>
    </c.Grid>
  );
}
```

## Optional HTML-like JSX (`@loyc/hydral/jsx`)

If you prefer writing familiar HTML tags in head-neutral components, opt in to Hydral's JSX runtime
for a project (`"jsxImportSource": "@loyc/hydral/jsx"` in `tsconfig.json`) or per file with a pragma:

```tsx
/** @jsxImportSource @loyc/hydral/jsx */

function Summary() {
  return (
    <div>
      <h2>Tank summary</h2>
      <p>Status: <b>Online</b></p>
      <table columns="120px 1fr">
        <thead>
          <tr><th>Metric</th><th>Reading</th></tr>
        </thead>
        <tbody>
          <tr><td>Pressure</td><td>2.4 bar</td></tr>
          <tr><td colSpan={2}>All checks passed</td></tr>
        </tbody>
      </table>
    </div>
  );
}
```

What `@loyc/hydral/jsx` converts:

- `<span>` and inline text tags (`<b>`, `<i>`, `<code>`, `<em>`, `<strong>`, etc.) become `m.Span`
  with the tag name added as a class (for example, `<b class="x">` becomes `<m.Span class="b x">`).
- `<div>` becomes `c.Div`; `<p>` becomes `<c.Div class="p">`; `<br/>` becomes a line break (`'\n'`,
  or `<br>` on HTML heads).
- `<h1>` … `<h6>` become `<m.Heading level={1..6}>`.
- `<table>` becomes `c.Grid`, `<tr>` becomes `c.GridRow`, `<td>` and `<th>` become `c.Div` (with
  class `th` on `<th>` and `style={{ gridColumn: 'span N' }}` for `colSpan={N}`), and `<thead>`,
  `<tbody>`, `<tfoot>` group their rows transparently. The rows can come from components if the table
  has `columns`.
- `display: 'flex'` in the style of a `<div>`, `<p>`, `<td>` or `<th>` makes a row, as in CSS. In the
  style of a `c.Div`, it makes a column, except in HTML heads.
- `<a>` becomes `m.Link`, `<img>` becomes `m.Image`, and `<progress>` becomes `m.ProgressBar`.

TypeScript restricts lowercase tags in those files to the supported subset and checks their props
against the corresponding Hydral widgets (and development builds warn in the console about props
that the widgets lack). If your app uses another JSX runtime such as Emotion, `@loyc/hydral/jsx` exports
`convertJsxTagsToWidgets()` and `convertCreateElementTags()` to wrap it.

To use other tags, add them with `addTagConversions()`; see
[Supporting more HTML and CSS](../third-party-components.mdx#supporting-more-html-and-css).

### Converting third-party elements (`globallyReplaceElementCreation`)

`@loyc/hydral/jsx` only transforms JSX in files compiled with it; it does not affect elements created
by third-party libraries or `React.createElement`. To convert those of a library, have your bundler
give it `@loyc/hydral/jsx/jsx-runtime` in place of `react/jsx-runtime`; see
[Third-party components](../third-party-components.mdx), which also says which
components that works for. Failing that, on non-HTML heads, `initUi` can patch React's element
creation functions globally to convert the same tag subset:

```ts
import { replaceElementCreation } from '@loyc/hydral/jsx';

initUi({ heads: nativeHead, globallyReplaceElementCreation: replaceElementCreation });
```

Use it only as a last resort on non-HTML heads: `initUi()` rejects it when an HTML head is active,
it breaks `react-native-web` (whose `View` renders `<div>`), it leaves unsupported props unchecked,
and ESM named imports or bundlers that copy `createElement` before `initUi()` runs bypass the patch.
See `UiSettings.globallyReplaceElementCreation` for the complete list of caveats.

## Escaping to HTML with `c.Html` and `isHtmlHead()`

When a component genuinely needs a browser-only feature — such as CSS floats, `<iframe>`, a canvas,
or a DOM ref — wrap it in `<c.Html>` with a `fallback` for non-HTML heads:

```tsx
import { c, isHtmlHead, m } from '@loyc/hydral/react';

function FloatedNote({ text }: { text: string }) {
  return (
    <c.Html fallback={<c.FlexRow style={{ justifyContent: 'flex-end' }}><m.Span>{text}</m.Span></c.FlexRow>}>
      <div style={{ float: 'right' }}>{text}</div>
    </c.Html>
  );
}
```

- `c.Html` renders `children` on heads whose `Head.rendersHtml` is `true` (`htmlHead`,
  `htmlMuiHead`, `html3dHead`) and renders `fallback` on other heads (`nativeHead`, `tuiHead`).
- Call `isHtmlHead()` when logic outside JSX (such as deciding whether to attach a DOM effect or
  choose a layout strategy) needs to know whether the active head renders to the DOM.
