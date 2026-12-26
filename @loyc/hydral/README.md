# @loyc/hydral: core of the Hydral multi-headed React UI toolkit

[Homepage, with live demos](https://hydral.loyc.net) · [Manual](https://hydral.loyc.net/introduction)

Hydral lets you write components once against renderer-neutral widgets, then choose a **head** at
startup: plain HTML (`@loyc/hydral-html`), Material UI (`@loyc/hydral-html-mui`), React Native
(`@loyc/hydral-native`), a text terminal (`@loyc/hydral-tui`), or an experimental 3D-backdrop web UI
(`@loyc/hydral-html-3d`).

This package provides everything every head shares:

- `@loyc/hydral` *(works without React)*: `Holder<T>`, `hold*` helpers (`holdProps`, `holdTree`,
  `holdWithUnit`, ...), `Unit`, number parsing/formatting, `Message` / `ValidationIssues`, reactive
  state (`makeReactiveState`, `box`, `runInAction`), and translation (`t`, `makeTranslator`,
  `widgetTranslations`).
- `@loyc/hydral/react`: the `e`, `c`, `m`, and `s` widget registries, `initUi()`, contexts,
  `useHeldState`, `reactive()`, `simpleReactivityAdapter`, `MessageBox`, and head-neutral behavior hooks.
- `@loyc/hydral/react/plain`: registers plain composite widgets (`DateBox`, `TimeBox`,
  `DateTimeBox`, color pickers) lazily; individual widget subpaths (`@loyc/hydral/react/dateBox`,
  etc.) are also available.
- `@loyc/hydral/css` *(works without React)*: the cross-head style language, CSS compiler, and `StyleEngine`.
- `@loyc/hydral/mobx`: `mobxReactivityAdapter` for MobX + `mobx-react-lite`.
- `@loyc/hydral/jsx`: optional JSX runtime converting HTML-like tags (`<b>`, `<div>`, `<table>`,
  ...) into Hydral widgets.

## Install

```sh
npm install @loyc/hydral @loyc/hydral-html   # or another head
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

initUi({ heads: htmlHead });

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

Pair with [@loyc/hydral-icons](https://www.npmjs.com/package/@loyc/hydral-icons) for Material icons
with `<m.Icon>`. See [the manual](https://hydral.loyc.net/introduction) for the full
documentation.

## License

Code is under the MIT License; built-in Material icon path data in `src/react/contracts/icons.ts` is derived
from Google's Material Icons and Material Symbols under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) (see [LICENSE](LICENSE)).
