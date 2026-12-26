---
title: Introduction
slug: /introduction
---

# Hydral

Hydral is a React UI toolkit in which you write a component once, and a **head** renders it: as HTML,
as Material UI, with a 3D backdrop, in React Native, or in a text terminal.

See [Why Hydral is Awesome](why-hydral-is-awesome.md) for what sets Hydral apart, such as tests
that read a screen as text, and details that other libraries get wrong.

The examples in this manual are live. Pick a tab to see one in another head, or edit its code.

```tsx demo code-below
const name = useHeldState('Tank 7');
const alarms = useHeldState(true);
return (
    <c.FlexCol gap={10}>
        <e.TextBox label="Name" value={name}/>
        <e.CheckBox label="Alarms" value={alarms}/>
        <m.Span>{`${name.get()}: alarms ${alarms.get() ? 'on' : 'off'}`}</m.Span>
    </c.FlexCol>
);
```

## Where to go next

- **To build an app**, [get started](getting-started.md), and then read about [holders](guides/holders.md). Look for
  widgets in the galleries of [editors](components/editors/index.md),
  [containers](components/containers/index.md) and [other widgets](components/misc/index.md), or try something bigger
  in the [playground](/playground). The pages under "Building apps" cover one topic each. You can also use
  [React components that were not made for Hydral](third-party-components.mdx), in every head.
- **To publish components made of Hydral widgets**, read
  [Writing components for libraries](extending/writing-components.md).
- **To support another platform or design system**, read [Building heads](extending/building-heads.md).

## The registries

`initUi({ heads })` populates four registries exported from `@loyc/hydral/react`:

| Registry | Role | Examples |
|---|---|---|
| `e` (editors) | Value editors bound to `Holder<T>` | `TextBox`, `NumberBox`, `Slider`, `Select`, `ListBox`, `ComboBox`, plus plain date/color widgets (`@loyc/hydral/react/plain`) |
| `c` (containers) | Layout, overlays, and HTML escape hatch | `FlexRow`, `FlexCol`, `Div`, `Grid`, `GridRow`, `SplitPane`, `Scroller`, `Tabs`, `Modal`, `Popup`, `Html` |
| `m` (misc) | Buttons, text, menus, icons, and drawing surfaces | `Button`, `FieldEditorFrame`, `Span`, `Heading`, `Icon`, `Svg`, `Menu`, `Link`, `Image`, `ProgressBar` |
| `s` (SVG) | Portable vector elements inside `<m.Svg>` | `G`, `Path`, `Circle`, `Rect`, `Text`, `LinearGradient`, `ClipPath` |

Widgets share data-oriented prop contracts (so editors for the same type, such as `e.NumberBox` and
`e.Slider`, are interchangeable), non-colliding head-specific `ComponentExtras` props (such as
`htmlInput` or `nativeTextInput`), standard `role` / `aria-*` accessibility props, head-neutral
dialogs (`useMessageBox()`), and subtree contexts (`LabelPlacementContext`, `TooltipModeContext`,
`ReadOnlyContext`, `IssuesContext`). See the [naming conventions](api/index.md#naming-conventions)
for how types and functions are named across packages, and
[the design notes](https://github.com/loycnet/hydral/blob/master/docs/design/widgets.md) for the
full catalog.

## Why Hydral?

- **vs `react-native-web` and Tamagui:** those toolkits start from React Native layout primitives
  (`View`, `Text`) and emulate them in the browser. Hydral starts from high-level, data-oriented
  widgets — two-way `Holder<T>` bindings, locale-aware numeric editors with units, validation
  contexts, searchable selects, virtualized lists, split panes, and SVG drawings — and renders
  them natively as HTML, Material UI, React Native, or a text terminal.
- **vs plain MUI (or web-only component libraries):** Material UI is web-only and uses separate
  `value` + `onChange` props on every control. Hydral includes MUI as one swappable head
  (`@loyc/hydral-html-mui`) so the same component code can also run as lightweight HTML, on mobile
  with React Native, or over SSH in a terminal, while keeping form code terse with holders.
- **Size:** an app contains only what it imports. A small form with its head takes less than 10 KiB
  (see [Minimizing bundle size](minimizing-bundle-size.mdx)).
