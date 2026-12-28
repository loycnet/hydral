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

## Rearranging a widget with `render`

Some libraries are "headless": they give you a widget's behavior, and you write all of its elements. In Hydral you can
start from a complete widget instead, and take over only its layout. Pass a function as `render`. It gets the widget's
pieces, which already work, and returns them in the arrangement that you want:

```tsx demo max-width=480
const level = useHeldState(60);
return (
    <c.FlexCol>
        <e.Slider label="Fill level" value={level} min={0} max={100} unit="%"
                  render={({ input, value, fraction = 0 }) => <>
                      {value}{input}<m.Span>{fraction > 0.5 ? 'plenty' : 'low'}</m.Span>
                  </>}/>
    </c.FlexCol>
);
```

The label, the tooltip and the error message stay where they were, outside your arrangement. These widgets have
`render`:

| Widget | Pieces |
|---|---|
| `e.Slider` | `input`, the track with its thumb; `value`, the text of the value with its unit; `fraction`, how far the value is from `min` (0) to `max` (1) |
| `e.RadioGroup`, `e.SegmentedControl`, `e.CheckBoxGroup`, `e.ToggleButtons` | `options`, an array with a control for each item of the `list`, in the same order, after one for "(None)" if the widget has `blank`; `isChosen(index)`, whether the option at an index of `options` (not of `list`) is chosen |
| `m.FieldEditorFrame` | `input`, the control; `value`, the text that a Slider or Stepper shows beside it |

With the options you can add a heading between two of them, put them in a grid, or show something beside the chosen one:

```tsx demo max-width=480
const plan = useHeldState('Team'), prices = { Solo: '$0', Team: '$12', Company: '$40' };
return (
    <c.FlexCol>
        <e.SegmentedControl label="Plan" value={plan} list={Object.keys(prices)} render={({ options, isChosen }) => (
            <c.Grid columns="1fr 1fr" style={{ columnGap: 10, rowGap: 6 }}>
                {options.map((option, i) => <c.GridRow key={i}>
                    {option}<m.Span class={isChosen(i) ? 'b' : undefined}>{Object.values(prices)[i]}</m.Span>
                </c.GridRow>)}
            </c.Grid>
        )}/>
    </c.FlexCol>
);
```

- **Use widgets such as `m.Span` and `c.Grid` in `render`** to make it work in every head, or tags with
  [`@loyc/hydral/jsx`](head-neutral.md#optional-html-like-jsx-loychydraljsx). If your app has only an HTML head, use
  any HTML elements.
- **Don't call hooks in `render`.** It is a function that the widget calls, not a component. Return a component of your
  own if you need hooks.
- **Return every piece once.** If you leave out `input` or some of the `options`, users cannot reach them.
- The buttons of a SegmentedControl or ToggleButtons are separate from each other in `render`, not joined.

To arrange every Slider of an app in the same way, [replace the widget](#replacing-a-widget) with one that passes
`render`. For a widget without `render`, or to choose the elements of the pieces too, build it
[from hooks](../extending/building-heads.md#step-3-build-a-widget-from-hooks).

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
other packages should find it, or be able to replace it. [Writing components in
libraries](../extending/writing-components.md#export-your-widgets-and-register-those-that-others-could-replace) explains how.
