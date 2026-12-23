# @loyc/hydral-tui: the terminal head of Hydral

[Homepage, with live demos](https://hydral.loyc.net) · [Manual](https://hydral.loyc.net/introduction)

Renders Hydral's widgets in a text terminal from Node.js 22.12 or later, including over SSH, with
mouse support, hover emulation, and joined box-drawing borders, styled by Hydral's `StyleEngine`
(`m.installTheme()`). Requires React 19.3 or later.

## Install

```sh
npm install @loyc/hydral @loyc/hydral-tui
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydral/react';
import { renderTui, tuiHead } from '@loyc/hydral-tui';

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

See [docs/design/tui-head.md](https://github.com/loycnet/hydral/blob/master/docs/design/tui-head.md)
for the terminal head design, and [the manual](https://hydral.loyc.net/introduction) for the full
documentation.

License: MIT
