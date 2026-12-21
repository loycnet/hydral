# @loyc/hydra-html-3d: an experimental 3D head of Hydra

`html3dHead` extends the HTML head with Three.js backdrops behind the HTML widgets: lit,
bump-mapped surfaces, bezel lights, parallax and leaning split panes, inside a `<Stage3d>`.
It is experimental.

```sh
npm install @loyc/hydra @loyc/hydra-html @loyc/hydra-html-3d three
```

```tsx
import { c, e, initUi, useHeldState } from '@loyc/hydra/react';
import { html3dHead } from '@loyc/hydra-html-3d';

initUi({ heads: html3dHead });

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
