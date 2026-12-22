# @loyc/hydra: core of the Hydra multi-headed React UI toolkit

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

Hydra lets you write components once against renderer-neutral widgets, then choose a **head** at
startup: plain HTML (`@loyc/hydra-html`), Material UI (`@loyc/hydra-html-mui`), React Native
(`@loyc/hydra-native`), a text terminal (`@loyc/hydra-tui`), or an experimental 3D-backdrop web UI
(`@loyc/hydra-html-3d`).

This package provides everything every head shares:

- `@loyc/hydra` *(works without React)*: `Holder<T>`, `hold*` helpers (`holdProps`, `holdTree`,
  `holdWithUnit`, ...), `Unit`, number parsing/formatting, `Message` / `ValidationIssues`, and
  translation (`t`, `makeTranslator`, `widgetTranslations`).
- `@loyc/hydra/react`: the `e`, `c`, `m`, and `s` widget registries, `initUi()`, contexts,
  `useHeldState`, `reactive()`, `dummyReactivityAdapter`, `simpleReactivityAdapter`, `MessageBox`,
  and head-neutral behavior hooks.
- `@loyc/hydra/react/plain`: registers plain composite widgets (`DateBox`, `TimeBox`,
  `DateTimeBox`, color pickers) lazily; individual widget subpaths (`@loyc/hydra/react/dateBox`,
  etc.) are also available.
- `@loyc/hydra/css` *(works without React)*: the cross-head style language, CSS compiler, and `StyleEngine`.
- `@loyc/hydra/mobx`: `mobxReactivityAdapter` for MobX + `mobx-react-lite`.
- `@loyc/hydra/jsx`: optional JSX runtime converting HTML-like tags (`<b>`, `<div>`, `<table>`,
  ...) into Hydra widgets.

## Install

```sh
npm install @loyc/hydra @loyc/hydra-html   # or another head
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html';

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

Pair with [@loyc/hydra-icons](https://www.npmjs.com/package/@loyc/hydra-icons) for Material icons
with `<m.Icon>`. See the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full
documentation and guides.

## License

Code is under the MIT License; built-in Material icon path data in `src/react/icons.ts` is derived
from Google's Material Icons and Material Symbols under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) (see [LICENSE](LICENSE)).
