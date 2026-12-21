# @loyc/hydra-html: the HTML head of Hydra

Renders Hydra's widgets as HTML elements, styled by compiling Hydra's style language to CSS.
Requires React 18 or later.

```sh
npm install @loyc/hydra @loyc/hydra-html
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
