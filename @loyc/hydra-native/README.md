# @loyc/hydra-native: the React Native head of Hydra

Renders Hydra's widgets with React Native components, styled by Hydra's `StyleEngine`.
Requires React 19, React Native 0.82 or later (the New Architecture) and `react-native-svg`.
Head-neutral code must not use HTML elements such as `<span>` or `<div>`: use `m.Span`,
`c.FlexCol` and the other widgets, or opt in to `@loyc/hydra/jsx`.

```sh
npm install @loyc/hydra @loyc/hydra-native react-native-svg
```

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { nativeHead } from '@loyc/hydra-native';

initUi({ heads: nativeHead });

function TankForm() {
  const name = useHeldState('Tank 7'), volume = useHeldState(1.5);
  return (
    <c.FlexCol gap={10}>
      <e.TextBox label="Name" value={name}/>
      <e.NumberBox label="Volume" value={volume} min={0}/>
    </c.FlexCol>
  );
}
```

See the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full guide.

License: MIT
