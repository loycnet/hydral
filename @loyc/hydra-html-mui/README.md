# @loyc/hydra-html-mui: the Material UI head of Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

`htmlMuiHead` builds on `@loyc/hydra-html`'s `htmlStructureHead` and replaces its editors, buttons,
menus, dialogs, tabs, and lists with Material UI 9 components themed by MUI's `ThemeProvider`.
Requires React 18 or later, `@mui/material` 9.6 or later, and Emotion.

## Install

```sh
npm install @loyc/hydra @loyc/hydra-html-mui @mui/material @emotion/react @emotion/styled
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { htmlMuiHead } from '@loyc/hydra-html-mui';

initUi({ heads: htmlMuiHead });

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

See the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full documentation and
guides.

License: MIT
