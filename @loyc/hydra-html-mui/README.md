# @loyc/hydra-html-mui: the Material UI head of Hydra

`htmlMuiHead` is the HTML head with its editors, buttons, menus, dialogs, tabs and lists made of
Material UI 9 components, themed by MUI's `ThemeProvider`. Requires `@mui/material` 9.6 or later
and Emotion.

```sh
npm install @loyc/hydra @loyc/hydra-html @loyc/hydra-html-mui @mui/material @emotion/react @emotion/styled
```

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { htmlMuiHead } from '@loyc/hydra-html-mui';

initUi({ heads: htmlMuiHead });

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
