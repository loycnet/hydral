# Hydra

[Homepage, with live demos](https://hydra.loyc.net) · [Manual](https://hydra.loyc.net/introduction)

A slim, multi-headed React UI toolkit: write components once, and choose a **head** at startup, which
renders them as plain HTML (`@loyc/hydra-html`), Material UI (`@loyc/hydra-html-mui`), React Native
(`@loyc/hydra-native`), a text terminal (`@loyc/hydra-tui`), or HTML with a 3D backdrop
(`@loyc/hydra-html-3d`, experimental).

**Size:** a sign-up form, together with the HTML head that renders it, takes less than 10 KiB minified and
gzipped, not counting React. An app contains only the head and the widgets that it imports. The manual
has [measured sizes](https://hydra.loyc.net/bundle-size) of bigger examples.

![Hydra HTML demo](@loyc/hydra-html/demo/demo.png)

## Quick start

```sh
npm install @loyc/hydra @loyc/hydra-html
```

```tsx
import { c, e, initUi, m, useHeldState } from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html'; // or htmlMuiHead, nativeHead, tuiHead...
import { createRoot } from 'react-dom/client';

initUi({ heads: htmlHead });

function TankForm() {
  const name = useHeldState('Tank 7'), volume = useHeldState(1500);
  return (
    <c.FlexCol gap={10}>
      <e.TextBox label="Name" value={name}/>
      <e.NumberBox label="Volume" value={volume} unit="L" min={0}/>
      <m.Button primary onClick={() => alert(`${name.get()}: ${volume.get()} L`)}>Save</m.Button>
    </c.FlexCol>
  );
}

createRoot(document.getElementById('root')!).render(<TankForm/>);
```

[Get started](https://hydra.loyc.net/getting-started) shows more, and the
[component pages](https://hydra.loyc.net/components/editors) have live examples of every widget, in every
head.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says how to build Hydra and run its tests and demos.
[AGENTS.md](AGENTS.md) describes the parts of this repository, and [docs/design](docs/design) records why
they are as they are.

## License

Hydra's code is under the [MIT License](LICENSE). The icons that its widgets draw
(`@loyc/hydra/src/react/icons.ts`) are derived from Google's Material Icons and Material Symbols under
the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
