# @loyc/hydra: the core of Hydra, a multi-headed React UI toolkit

Hydra lets you write components once against renderer-neutral widgets, then render them
with a **head** you choose at startup: HTML (`@loyc/hydra-html`), Material UI
(`@loyc/hydra-html-mui`), React Native (`@loyc/hydra-native`) or a text terminal
(`@loyc/hydra-tui`).

This package holds what every head shares:

- `@loyc/hydra` (no React needed): `Holder<T>`, a get/set wrapper around a value, and the
  `hold*` functions that make holders; units, number parsing, validation messages and translation.
- `@loyc/hydra/react`: the widget registries `e` (editors), `c` (containers), `m` (other widgets)
  and `s` (SVG), `initUi()`, contexts and head-neutral behavior hooks.
- `@loyc/hydra/css`: the style language that every head understands.
- `@loyc/hydra/mobx`: an optional MobX reactivity adapter.
- `@loyc/hydra/jsx`: an optional JSX runtime that turns HTML-like tags such as `<b>` and `<div>`
  into widgets.

```sh
npm install @loyc/hydra @loyc/hydra-html   # or another head
```

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html';

initUi({ heads: htmlHead });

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
