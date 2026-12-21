# @loyc/hydra-tui: the terminal head of Hydra

Renders Hydra's widgets in a text terminal from Node.js 22.12 or later, also over SSH, with the
mouse, hover and joined box-drawing borders. Requires React 19.3 or later.

```sh
npm install @loyc/hydra @loyc/hydra-tui
```

```tsx
import { initUi } from '@loyc/hydra/react';
import { renderTui, tuiHead } from '@loyc/hydra-tui';

initUi({ heads: tuiHead });
const app = await renderTui(<TankForm/>, { input: process.stdin, output: process.stdout });
await app.exited; // after app.exit(), or Ctrl+C when nothing handles it
```

See [docs/design/tui-head.md](https://github.com/loycnet/hydra/blob/master/docs/design/tui-head.md) for the design.

See the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full guide.

License: MIT
