# Customizing Widgets

This page is for app developers who want to replace some of Hydral's widgets with their own. To change only how
widgets look, [install a theme](styling.md#installing-a-theme) instead.

## Replacing a widget

Pass `initUi` an array as its `heads` option: first a head, then your widgets. Where two entries have the same name, the later one wins:

```tsx
import { initUi, type TextBoxProps } from '@loyc/hydral/react';
import { htmlHead, TextBox as HtmlTextBox } from '@loyc/hydral-html';

function MonospaceTextBox<T = string>(props: TextBoxProps<T>) {
  return <HtmlTextBox {...props} style={{ fontFamily: 'monospace', ...props.style }}/>;
}

initUi({ heads: [htmlHead, { e: { TextBox: MonospaceTextBox } }] });
```

Hydral's widgets find each other in the registries `e`, `c`, `m` and `s`, so your widget also appears inside other
widgets. For example, the search box of `e.Select` is an `e.TextBox`, so it becomes monospaced too.

Follow these rules:

- **Import the original widget from the head**, as `HtmlTextBox` above. If `MonospaceTextBox` rendered
  `<e.TextBox>`, it would render itself forever.
- **Pass on all the props that you don't handle**, since other widgets rely on them.
- **List every head each time you call `initUi({ heads })`.** The call removes the widgets that earlier heads
  provided. (Widgets that a library registered when you imported it stay.)
- **Write `<e.TextBox>` in your components. Don't write `const { TextBox } = e` at the top of a module**: if that
  line runs before `initUi`, `TextBox` is a stub that throws an error when it renders.

## Changing the default editor of a type

`e.Boolean`, `e.Number`, `e.String` and the other [generic editors](/components/generic) are named after the type of
value that they edit. To choose which widget your app uses for a type, replace its generic editor:

```tsx
initUi({ heads: [htmlHead, { e: {
  Boolean: p => <e.CheckBox {...p}/>,
  // The choice can depend on the props
  Number: p => p.min !== undefined && p.max !== undefined ? <e.Slider {...p}/> : <e.NumberBox {...p}/>,
  // A ListBox calls the holder of an array `selection`
  MultiChoice: ({ value, ...p }) => <e.ListBox {...p} selection={value}/>,
} }] });
```

To change every Switch in the app, including those that `e.Boolean` renders, replace `e.Switch` instead.

## Adding a widget to the registries

You rarely need to: import your own components and render them as in any React app. Register a widget only if
other packages should find it, or be able to replace it. [Writing components for
libraries](../extending/writing-components.md#export-your-widgets-and-register-those-that-others-could-replace) explains how.
