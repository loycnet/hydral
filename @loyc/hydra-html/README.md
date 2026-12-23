# @loyc/hydra-html: the HTML head of Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

Renders Hydra's widgets as lightweight HTML elements, styled by CSS `@layer` rules that your own CSS and
themes (`m.installTheme()`) override. A small form, with this head and the core, takes less than 10 KiB
minified and gzipped, not counting React (see [Bundle size](https://hydra.loyc.net/bundle-size)). Also exports `htmlStructureHead` for building
custom web heads that replace only the interactive controls. Requires React 18 or later.

## Install

```sh
npm install @loyc/hydra @loyc/hydra-html
```

## Minimal example

```tsx
import { c, e, initUi, m, useHeldState } from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html';

initUi({ heads: htmlHead });
m.installTheme({ '*': { '--h-accent': '#0a66c2' } });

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

See [the manual](https://hydra.loyc.net/introduction) for the full
documentation.

License: MIT
