# @loyc/hydra-html-3d: experimental 3D-backdrop head of Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

`html3dHead` extends `@loyc/hydra-html` with Three.js backdrops behind real HTML widgets: lit,
bump-mapped surfaces, bezel lights, camera parallax, and leaning overlapping `SplitPane`s inside a
`<Stage3d>`. **This head is experimental.** Requires React 18 or later.

## Install

```sh
npm install @loyc/hydra @loyc/hydra-html-3d
```

## Minimal example

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { html3dHead, Stage3d } from '@loyc/hydra-html-3d';

initUi({ heads: html3dHead });

function App() {
  const name = useHeldState('Tank 7');
  const volume = useHeldState(1.5);
  return (
    <Stage3d mode="dark" scrollable>
      <c.GroupBox title="Tank" gap={10}>
        <e.TextBox label="Name" value={name}/>
        <e.NumberBox label="Volume" value={volume} min={0}/>
      </c.GroupBox>
    </Stage3d>
  );
}
```

See the [Hydra repository](https://github.com/loycnet/hydra#readme) for the full documentation and
guides.

License: MIT
