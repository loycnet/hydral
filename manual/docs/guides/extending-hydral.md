# Extending Hydral and Building Heads

Hydral's registries (`e`, `c`, `m`, and `s`) are plain objects populated by `initUi()`. Because
Hydral's own widgets call each other through those registries — for example, every editor renders
`<m.FieldEditorFrame>`, and searchable `e.Select` renders `<e.ListBox>` inside `<c.Popup>` — replacing one
widget automatically updates every widget built on top of it.

If you publish widgets as an npm package, see also
[Guidelines for library authors](library-author-guidelines.md).

## Overriding individual widgets

Pass an array of heads to `initUi({ heads: [...] })`. Entries are merged in order, so later heads
override earlier ones:

```tsx
import { c, e, initUi, type TextBoxProps } from '@loyc/hydral/react';
import { htmlHead, TextBox as HtmlTextBox } from '@loyc/hydral-html';

function MonospaceTextBox<T = string>(props: TextBoxProps<T>) {
  return <HtmlTextBox {...props} style={{ fontFamily: 'monospace', ...props.style }}/>;
}

initUi({ heads: [htmlHead, { e: { TextBox: MonospaceTextBox } }] });
```

Calling `initUi({ heads })` again replaces everything that earlier heads provided, so list all the heads
each time. Widgets that a library added with `setRegistryDefaults` stay (see
[Guidelines for library authors](library-author-guidelines.md)).

Do not destructure a registry (`const { TextBox } = e`) before `initUi()` runs, or you will capture
the uninitialized stubs that throw when rendered.

## Changing the default editor of a type

`e.Boolean`, `e.Number`, `e.String` and the other [generic editors](/components/generic) are named
after the type of value that they edit, and render the app's default editor of it. Change a default
by replacing the generic editor:

```tsx
initUi({ heads: [htmlHead, { e: {
  Boolean: p => <e.CheckBox {...p}/>,
  // A default can depend on the props
  Number: p => p.min !== undefined && p.max !== undefined ? <e.Slider {...p}/> : <e.NumberBox {...p}/>,
  // A ListBox calls the holder of an array `selection`
  MultiChoice: ({ value, ...p }) => <e.ListBox {...p} selection={value}/>,
} }] });
```

A generic editor finds its widget in the registry when it renders, so if you replace `e.Switch`
instead, `e.Boolean` renders your Switch too.

## Extending an existing head

You do not have to implement all 40+ widgets from scratch to build a customized web head. Hydral's
own heads demonstrate two patterns:

1. **Replace only the interactive controls (`htmlStructureHead`):** `@loyc/hydral-html` exports
   `htmlStructureHead` (containers, `m.Span`, `m.Heading`, `c.Grid`, `c.Html`, `m.Svg`, and `s.*`)
   separately from `htmlHead` so bundlers can drop the plain HTML controls you replace.
   `@loyc/hydral-html-mui` builds `htmlMuiHead` by spreading `htmlStructureHead`, keeping a few
   plain HTML helpers (`InfoTip`, `Separator`, `StepperButtons`), and supplying Material UI
   implementations for editors, buttons, menus, dialogs, tabs, and lists.
2. **Layer behavior onto `htmlHead`:** `@loyc/hydral-html-3d` *(experimental)* builds `html3dHead`
   by spreading `htmlHead` and overriding only the containers (`Div`, `FlexRow`, `FlexCol`,
   `GroupBox`, `Scroller`, `SplitPane`) and `ListBox` so they register 3D backdrops with an
   enclosing `<Stage3d>`.

```ts
import type { Head } from '@loyc/hydral/react';
import { htmlStructureHead } from '@loyc/hydral-html';

export const myCustomHead: Head = {
  ...htmlStructureHead,
  e: {
    ...htmlStructureHead.e,
    // Supply custom editors here
  },
};
```

## Adding head-specific props (`ComponentExtras`)

Each component prop contract in `@loyc/hydral/react` intersects an empty interface inside the
`ComponentExtras` namespace (such as `ComponentExtras.TextBox` or `ComponentExtras.Button`). Heads
augment those interfaces with a head-specific prefix via TypeScript module augmentation so
head-specific props cannot collide across heads and other heads ignore them safely:

```ts
declare module '@loyc/hydral/react' {
  namespace ComponentExtras {
    interface TextBox {
      myHeadSpellCheck?: boolean;
    }
  }
}
```

## Building a brand-new head

To target a new renderer (like `@loyc/hydral-native` or `@loyc/hydral-tui`), implement a `Head`
object:

```ts
export interface Head {
  e?: Partial<Editors>;
  c?: Partial<Containers>;
  m?: Partial<MiscComponents>;
  s?: Partial<SvgImplementations>;
  rendersHtml?: boolean;
  installTheme?(sheet: StyleSheet): () => void;
  useClipboard?(): TextClipboard;
  setUp?(): void;
}
```

Practical tips when implementing a new head:

- **Reuse core's head-neutral hooks:** `@loyc/hydral/impl` provides `useField`, `useTextEditing`,
  `useNumberEditing`, `useChoice`, `useMultiChoice`, `useListEditing`, `useSelectSearch`,
  `useSelectPopup`, `useComboBoxList`, `planRows`, `getMenuKeyAction`, `getTabKeyAction`,
  `useSplitPane`, `useDragging`, `useScrollBar`, `makeSvgDrawing`, and `useSvgPaint` so you only
  write the rendering layer. See [Naming conventions](/api/#naming-conventions) for how `@loyc/hydral/impl`
  types and hooks are named.
- **Wrap widgets in `reactive()`:** every widget should be wrapped in `reactive()` from
  `@loyc/hydral/react` so it works with both `simpleReactivityAdapter` and `mobxReactivityAdapter`.
- **Translate the widgets' own phrases:** call `addDefaultTranslations(widgetTranslations)` (from
  `@loyc/hydral`) in `setUp`.
- **Style with `@loyc/hydral/css`:** compile style sheets with `compileStyleSheets()` for CSS-based
  heads, or evaluate them with `StyleEngine` for non-browser renderers.
- **Plain widgets come for free:** `DateBox`, `TimeBox`, `DateTimeBox`, `PresetColors`,
  `ColorWheel`, `ColorBar`, `ColorChoice`, and `ColorSelect` are composed purely from registry
  widgets and work automatically once the core widgets exist.
- **Verify with conformance tests:** run your head against `test-kit/headConformance.tsx` (and
  `test-kit/svgConformance.tsx` for SVG) to check editing, validation, accessibility, lists,
  overlays, and events.

See [docs/design/widgets.md](https://github.com/loycnet/hydral/blob/master/docs/design/widgets.md) for the complete head implementation contract.
