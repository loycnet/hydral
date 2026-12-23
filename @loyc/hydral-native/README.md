# @loyc/hydral-native: the React Native head of Hydral

[Homepage, with live demos](https://hydral.loyc.net) · [Manual](https://hydral.loyc.net/introduction)

Renders Hydral's widgets with React Native components, styled by Hydral's `StyleEngine`
(`m.installTheme()`). Requires React 19, React Native 0.82 or later (New Architecture), and
`react-native-svg`.

Head-neutral components must not render raw HTML elements such as `<span>` or `<div>`: use
`m.Span`, `c.Div`, `c.FlexCol`, `c.Grid`, and the other widgets, or opt in to `@loyc/hydral/jsx`
(see the [Head-neutral UI guide](https://hydral.loyc.net/guides/head-neutral)).

## Install

```sh
npm install @loyc/hydral @loyc/hydral-native react-native-svg
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydral/react';
import { nativeHead } from '@loyc/hydral-native';

initUi({ heads: nativeHead });

function TankForm() {
  const name = useHeldState('Tank 7');
  const volume = useHeldState(1.5);
  return (
    <c.FlexCol gap={10}>
      <e.TextBox label="Name" value={name}/>
      <e.NumberBox label="Volume" value={volume} min={0}/>
    </c.FlexCol>
  );
}
```

See [the manual](https://hydral.loyc.net/introduction) for the full
documentation,
guides, and React Native pitfalls.

License: MIT
