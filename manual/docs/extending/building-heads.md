# Building Heads

A **head** is a set of widgets that fills the registries `e`, `c`, `m` and `s` for one platform or design system. This
page is for people who write one. You probably don't need a head of your own:

- To replace a few widgets in an app, see [Customizing widgets](../guides/customizing-widgets.md).
- To offer new widgets that work in every head, see [Writing components for libraries](writing-components.md).

## Choose a starting point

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

**To change what surrounds the controls, start from `htmlHead`.** Spread it in the same way and replace only the
widgets that differ. The experimental `@loyc/hydral-html-3d` replaces the containers and `ListBox`, to draw a 3D
backdrop behind them.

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
| `useClipboard()` | A hook that returns a `TextClipboard`. |
| `setUp()` | Do what must happen when the app calls `initUi`, such as adding translations. Do it here rather than at the top level of a module, so that importing your package has no side effects. |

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
  result to your platform's styles.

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
