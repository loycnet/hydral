# Building Heads

A **head** is a set of widgets that fills the registries `e`, `c`, `m` and `s` for one platform or design system. This
page starts with a tour of a small head, and then lists what a complete one needs. You may not need a head of your own:

- To replace or rearrange a few widgets in an app, see [Customizing widgets](../guides/customizing-widgets.md).
- To offer new widgets that work in every head, see [Writing components in libraries](writing-components.md).

## Tour: a head made of blocks

The tab **Custom**, which every example in this manual has, shows `blocksHead`. Its fields are tall and square, with
their labels inside: a CheckBox is a button that stays down, a Slider fills its whole block, and a TextBox grows as
its text wraps. The other tabs run the same code:

```tsx demo head=custom max-width=480
const name = useHeldState('The Hydra of Lerna, whose nine heads grow back in pairs unless you burn the necks');
const level = useHeldState(60), mood = useHeldState('Alert');
const fire = useHeldState(true), hidden = useHeldState(false);
return (
    <c.FlexCol gap={10}>
        <e.TextBox label="Name" value={name}/>
        <e.Slider label="Anger" value={level} min={0} max={100} unit="%"/>
        <e.SegmentedControl label="Mood" value={mood} list={['Sleepy', 'Alert', 'Hungry']}/>
        <e.CheckBox label="Breathes fire" value={fire}/>
        <e.Switch label="Hidden" value={hidden}/>
    </c.FlexCol>
);
```

The head has three files, in [`demo/blocks/`](https://github.com/loycnet/hydral/tree/master/demo/blocks). It starts from
`htmlHead`, and `composeHeads` replaces only the widgets that differ:

```tsx from=../demo/blocks/head.ts#blocksHead
/** A head whose fields are blocks: tall, square, with the label inside. It is `htmlHead` with
 *  another style sheet and a few widgets of its own. The manual's page "Building heads" is a tour
 *  of it. */
export const blocksHead = composeHeads(htmlHead, {
    e: { CheckBox, Slider, Switch, TextBox },
    m: { Button, FieldEditorFrame },
    setUp: () => htmlHead.installTheme(blocksSheet),
});
```

Everything else, such as lists, popups, date pickers and the keyboard support of all of them, comes from `htmlHead`.
There are three ways to make a widget different. Use the first one that is enough, because the later ones
leave more of the work to you.

### Step 1: restyle a widget

Most blocks are the HTML head's widgets with other styles. `setUp` installs the style sheet as a theme, so it beats
the HTML head's own styles, and lists only what differs from them. For example, this part of
[`sheet.ts`](https://github.com/loycnet/hydral/blob/master/demo/blocks/sheet.ts) makes a CheckBox and a Switch look like
buttons:

```ts
'CheckBox.blocks, Switch.blocks': {
  '& check': { ...block, display: 'flex', gap: 10, padding: '6px 12px', fontWeight: 600 },
  '&:checked check': { borderColor: accent, backgroundColor: accent, color: accentText },
}
```

`check` is the part of these widgets that holds the box and its label. See [Styling](../guides/styling.md) for
the selectors, and look for the names of parts in the HTML head's
[`defaults.ts`](https://github.com/loycnet/hydral/blob/master/@loyc/hydral-html/src/css/defaults.ts).

Some widgets also need other defaults for their props. Wrap the original widget, and pass on the props that you don't
handle:

```tsx from=../demo/blocks/widgets.tsx#CheckBox
/** A button that stays down while it is checked. */
export function CheckBox(p: CheckBoxProps) {
    return <HtmlCheckBox {...p} labelAfter/>;
}
```

A label inside the block is a matter of styles too: `labelPlacement="border"` puts the label in the same element as the
control, and the style sheet draws the border around both. So the head's `FieldEditorFrame`, which surrounds every
editor, makes `'border'` the default:

```tsx from=../demo/blocks/widgets.tsx#FieldEditorFrame
/** The frame around every editor. Unless told otherwise, it puts the label inside the block. */
export function FieldEditorFrame(p: FieldEditorFrameProps) {
    // These draw a block of their own, with the label in it
    const isBlock = p.type === 'CheckBox' || p.type === 'Switch';
    return <HtmlFieldEditorFrame {...p} className={joinClasses('blocks', p.className)}
                                 labelPlacement={isBlock ? 'none' : p.labelPlacement ?? 'border'}/>;
}
```

It also adds the class `blocks`, to which all rules of the style sheet apply. You need such a class only if a page can
show another HTML head too, as this manual does, since CSS applies to the whole page.

### Step 2: rearrange a widget's pieces with `render`

The Slider puts its label and value on top of its track, on the side that has more room. No style sheet can do that,
since the pieces must move into another element. The prop `render` of the original Slider provides the pieces, and the
new Slider returns them in elements of its own:

```tsx from=../demo/blocks/widgets.tsx#Slider
/** A block that is filled up to the value. Its text is on the side that has more room. */
export function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const context = useContext(LabelPlacementContext), placement = p.labelPlacement ?? context ?? 'border';
    const isLabelInside = placement === 'border' && !p.render; // else the frame shows it
    installCss(sliderThumbCss);
    return <HtmlSlider {...p} labelPlacement={isLabelInside ? 'none' : placement} render={p.render ?? renderBlock}/>;

    function renderBlock({ input, value, fraction = 0 }: SliderPieces) {
        return (
            <div className={fraction > 0.5 ? 'blocks-slider filled' : 'blocks-slider'}
                 style={{ '--filled': `${fraction * 100}%` } as CSSProperties}>
                {input /* covers the block, but is invisible */}
                <div className="blocks-slider-text">
                    {isLabelInside && <span className="blocks-slider-label" aria-hidden>{p.label}</span>}
                    {value}
                </div>
            </div>
        );
    }
}
```

`input` is still the HTML head's `<input type="range">`, so dragging, arrow keys, validation and screen readers work as
before. Here it is invisible and covers the whole block. `fraction` says how much of the block to fill. When it crosses
50%, the text slides to the other side, because the style sheet gives the text a
[`transition`](../guides/styling.md). See
[Rearranging a widget](../guides/customizing-widgets.md#rearranging-a-widget-with-render) for the widgets that have
`render` and the pieces that they provide.

### Step 3: build a widget from hooks

An `<input>` cannot wrap its text, so the TextBox needs another element, a `<textarea>`. The hooks in
`@loyc/hydral/impl` provide everything about a text box except the element: `useTextEditing` keeps the text while the user
types, parses it and stores it, and `useField` handles validation, `readOnly` and `disabled`:

```tsx
const WrappingTextBox = reactive(function WrappingTextBox<T>(p: TextBoxProps<T>) {
  const editing = useTextEditing(p);
  const field = useField(p, editing.error);
  const events = getTextEvents<HTMLTextAreaElement>(editing, undefined);
  return (
    <m.FieldEditorFrame {...getFieldFrameProps('TextBox', p, field)}>
      <textarea {...getControlAttributes(p, field)} {...events} rows={1} className={partClass('input')}
                value={editing.text} placeholder={p.placeholder} readOnly={field.readOnly}
                disabled={field.disabled}/>
    </m.FieldEditorFrame>
  );
});
```

This leaves out a few lines that handle Enter and pasted line breaks; see
[`widgets.tsx`](https://github.com/loycnet/hydral/blob/master/demo/blocks/widgets.tsx). `getTextEvents`,
`getControlAttributes` and `partClass` come from `@loyc/hydral-html`, and are useful in any head that renders HTML.

### Step 4: test it

`blocksHead` runs [the same tests](#test-the-head) as Hydral's own heads. It skips only one, about where a Slider shows its
value. Its own tests,
[`head.test.tsx`](https://github.com/loycnet/hydral/blob/master/demo/blocks/head.test.tsx), check what differs from
other heads, such as the side of the Slider's text.

### Change the layout of an app's form

A head can also lay out an app's form in its own way. The [demo](pathname:///demo) has one column in every head but the
custom one, where it has two. Its code, which all heads share, only names the form: `<c.FlexCol
className="tank-form">`. The custom head's theme turns that into a grid:

```ts
'.tank-form': {
  display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))',
  '& > FlexRow, & > ProgressBar, & > TextArea': { gridColumn: '1 / -1' },
}
```

The homepage's custom head goes further. It wraps `html3dHead`, and shows the fields of a `c.FlexCol` side by side with
their controls turned by `writingMode: 'vertical-rl'`. (`rotate` would not do: it turns what an element looks like, but
not the room that it takes.) Its primary button is an SVG drawing of an axe inside the HTML head's `Button`, so it is
still a `<button>` for the keyboard and screen readers. See
[`manual/src/home/columns/`](https://github.com/loycnet/hydral/tree/master/manual/src/home/columns).

## Choose a starting point

**To change some widgets of a head, start from that head** with `composeHeads`, as the tour does. It also combines
`setUp`: that of `htmlHead` runs first, and then yours.

**For a web design system, start from `htmlStructureHead`.** It has the widgets of `@loyc/hydral-html` that arrange
others or draw (such as `c.FlexRow`, `c.Grid`, `c.Tabs`, `m.Span`, `m.Svg`), without its editors, buttons and other
controls, so apps don't bundle controls that you replace. Spread it, and add your own controls:

```ts
import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import type { Head } from '@loyc/hydral/react';
import { htmlStructureHead, InfoTip, Separator, StepperButtons } from '@loyc/hydral-html';

import { Button } from './Button.js';
import { TextBox } from './TextBox.js';

export const acmeHead = {
  ...htmlStructureHead,
  e: { ...htmlStructureHead.e, TextBox /* , and the other editors */ },
  m: { ...htmlStructureHead.m, InfoTip, Separator, StepperButtons, Button /* , ... */ },
  setUp() {
    htmlStructureHead.setUp(); // sets up themes and nested styles
    addDefaultTranslations(widgetTranslations);
  },
} satisfies Head;
```

If you define `setUp`, call that of the head you spread, as above, because yours replaces it.
[`@loyc/hydral-html-mui`](https://github.com/loycnet/hydral/blob/master/@loyc/hydral-html-mui/src/head.ts) is a
complete example. It borrows `InfoTip`, `Separator` and `StepperButtons` from the HTML head, and makes the other
controls from Material UI's components.

**To change what surrounds the controls, start from `htmlHead`.** The experimental `@loyc/hydral-html-3d` replaces the
containers and `ListBox`, to draw a 3D backdrop behind them.

**For a platform without HTML, start from nothing**, and implement every widget. Read the source of
`@loyc/hydral-native` or `@loyc/hydral-tui` first.

## Implement `Head`

Export an object with these members. All are optional in the type, so that small sets of overrides are heads too, but a
whole head needs nearly all of them:

| Member | What to provide |
|---|---|
| `e`, `c`, `m` | A component for each widget. Leave out only the generic editors (such as `e.Number`) and the date, time and color editors, which the core makes out of your other widgets. |
| `s` | A component or tag for each SVG element, to use inside `m.Svg`. |
| `rendersHtml` | `true` if you render to the DOM, otherwise `false`. It decides whether `c.Html` shows its children or its `fallback`. |
| `installTheme(sheet)` | Add a theme that beats the default styles and earlier themes, and return a function that removes it. |
| `clipboard` | A `HeadClipboard`, for `copyToClipboard()`, `useClipboard()` and so on. Web heads can use `browserClipboard` of `@loyc/hydral-html`. |
| `useClipboard()` | A hook that returns the `HeadClipboard` of the component that calls it. Provide it only if one process can serve several users, as a terminal head can. |
| `setUp()` | Do what must happen when the app calls `initUi`, such as adding translations. Do it here rather than at the top level of a module, so that importing your package has no side effects. If it returns a function, `initUi` calls that when it installs other heads: use it to remove a theme that `setUp` installed. |

Use the components `Stepper` and `Icon` of `@loyc/hydral/react` unless your platform needs its own: they are made of
other widgets.

## Write the widgets

- **Take the props types from `@loyc/hydral/react`**, such as `TextBoxProps`, and support all of their props.
- **Take the behavior from `@loyc/hydral/impl`.** It has hooks for text and number editing (`useTextEditing`,
  `useNumberEditing`), choices and lists (`useChoice`, `useListEditing`, `useSelectSearch`), dragging (`useDragging`),
  scroll bars (`useScrollBar`), split panes (`useSplitPane`) and more. Write only the rendering, measuring and event
  forwarding yourself. See [Naming conventions](/api/#naming-conventions) for how hooks and types are named.
- **Wrap every widget in `reactive()`** from `@loyc/hydral/react`, so that it re-renders when reactive state
  that it reads changes. If the widget has a `ref` prop, use `reactiveWithRef()` instead, and put the `forwardedRef` prop
  that it passes you on your element. Otherwise the ref is lost in React 18 and Preact 10.
- **In an editor, call `useField(p, ownError)`**, and render `m.FieldEditorFrame` with the props from
  `getFieldFrameProps` around the control. The frame shows the label, tooltip and messages.
- **For drawings (`m.Svg`), use `makeSvgDrawing`** for the `DrawingHandle` and hit testing, and `useSvgPaint` for paints
  and inline gradients.
- **Store a value only if `field.editable` is true**, and call `p.value.set(x)` as a method, never detached.
- **Render other widgets through the registries**: `<m.Button>`, not your own `<Button>`. Then an app that replaces
  `m.Button` changes the buttons inside your widgets too.

## Apply the styles

- **If you render HTML**, compile style sheets to CSS with `compileStyleSheets` from `@loyc/hydral/css`. If you spread
  `htmlStructureHead` or `htmlHead`, `installTheme` already does so.
- **On other platforms**, compute each widget's style with `StyleEngine` from `@loyc/hydral/css`, and convert the
  result to your platform's styles. To animate changes as the CSS property `transition` says, pass a node's old and
  new styles to `startTransitions`, then draw the node with `getTransitionValues` until `getTransitionsEnd`.

Give style sheets this order of priority, from lowest to highest: your head's default style sheet, those that libraries
added (`getDefaultStyles()`), themes in the order in which they were installed, and each widget's `style` prop. Pass
`watchStyleAdditions` a function that recomputes the styles, because a library can add styles after your head is set up.

## Name head-specific props after your head

If a widget needs a prop that only your head supports, declare it by augmenting the widget's interface in
`ComponentExtras`. Start its name with your head's name, so that it cannot collide with a prop of another head:

```ts
declare module '@loyc/hydral/react' {
  namespace ComponentExtras {
    interface TextBox {
      acmeSpellCheck?: boolean;
    }
  }
}
```

Other heads ignore the prop. Don't require it: components written for every head won't pass it.

## Translate the head's phrases

Your widgets show some phrases that the app does not supply, such as "No matches" in a searchable Select. The hooks in
`@loyc/hydral/impl` produce some of them too, such as "Please enter a number". Apps expect these in the user's language
without any setup:

1. **Pass each phrase to `t()` from `@loyc/hydral` while the widget renders**, including names for screen readers. Don't
   call `t()` at the top level of a module, where it would run before the app chooses its language.
2. **Use Hydral's wording where you can.** `widgetTranslations` has translations of the phrases of Hydral's own heads
   into eight languages. They apply only if your English phrase is identical to a key of that map: write
   `t('No matches')`, not `t('No results')`.
3. **Call `addDefaultTranslations(widgetTranslations)` in `setUp`.** Without it, your widgets show English. Call it even
   if you spread `htmlStructureHead`, which does not include the translations.
4. **If you have phrases that Hydral lacks, add a map of your own**, also in `setUp`:

   ```ts
   setUp() {
     addDefaultTranslations(widgetTranslations);
     addDefaultTranslations({ 'Copy mode': { de: 'Kopiermodus', fr: 'Mode copie' } });
   }
   ```

   See [Translations](writing-components.md#translations) for placeholders, plurals and phrases with two meanings,
   which work the same way in heads and libraries.
5. **If you draw your own date, time or color editors, add `dateTranslations` or `colorTranslations` too.** The core's
   versions of these editors add them when they are imported, but yours replace those.
6. **Don't call `setLanguage` or `setTranslators`.** They belong to the app, whose translators take priority over
   everything that you add with `addDefaultTranslations`.

If apps that use your head care about a few KiB, also export a variant whose `setUp` doesn't add translations, as
`@loyc/hydral-html` does with `htmlHeadWithoutTranslations`. Put it in a module of its own, or bundlers may include
the translations anyway.

## Test the head

Hydral's repository has tests that every head must pass, in
[`test-kit/`](https://github.com/loycnet/hydral/tree/master/test-kit). It is not published on npm, so clone the
repository to use it.

1. Write a `Driver` (see `test-kit/driver.ts`), which renders, types, clicks and reads text on your platform. If your
   head runs in jsdom, use `makeDomDriver` of `test-kit/domDriver.ts`.
2. Call `describeSharedBehavior(acmeHead, driver)` in a test file. It tests editors, lists, overlays and layout.
3. If your head renders HTML, also call `describeHeadConformance('Acme head', acmeHead)`, which tests ARIA attributes and
   focus.
4. If your head renders SVG elements in jsdom, also call `describeSvgConformance(acmeHead)`.
5. Look at the result on the real platform. These tests don't check what the widgets look like.

See the [design notes](https://github.com/loycnet/hydral/blob/master/docs/design/widgets.md) for how each widget must
behave.
