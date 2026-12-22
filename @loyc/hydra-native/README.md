# @loyc/hydra-native: the React Native head of Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

Renders Hydra's widgets with React Native components, styled by Hydra's `StyleEngine`
(`m.installTheme()`). Requires React 19, React Native 0.82 or later (New Architecture), and
`react-native-svg`.

Head-neutral components must not render raw HTML elements such as `<span>` or `<div>`: use
`m.Span`, `c.Div`, `c.FlexCol`, `c.Grid`, and the other widgets, or opt in to `@loyc/hydra/jsx`
(see the [Head-neutral UI guide](https://github.com/loycnet/hydra/blob/master/docs/head-neutral.md)).

## Install

```sh
npm install @loyc/hydra @loyc/hydra-native react-native-svg
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { nativeHead } from '@loyc/hydra-native';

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

See the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full documentation,
guides, and React Native pitfalls.

License: MIT
