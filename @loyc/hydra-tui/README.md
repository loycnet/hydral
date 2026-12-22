# @loyc/hydra-tui: the terminal head of Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

Renders Hydra's widgets in a text terminal from Node.js 22.12 or later, including over SSH, with
mouse support, hover emulation, and joined box-drawing borders, styled by Hydra's `StyleEngine`
(`m.installTheme()`). Requires React 19.3 or later.

## Install

```sh
npm install @loyc/hydra @loyc/hydra-tui
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { renderTui, tuiHead } from '@loyc/hydra-tui';

initUi({ heads: tuiHead });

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

const app = await renderTui(<TankForm/>, { input: process.stdin, output: process.stdout });
await app.exited; // resolves after app.exit(), or Ctrl+C when nothing handles it
```

See [docs/design/tui-head.md](https://github.com/loycnet/hydra/blob/master/docs/design/tui-head.md)
for the terminal head design, and the [Hydra repository](https://github.com/loycnet/hydra#readme)
for the full documentation and guides.

License: MIT
