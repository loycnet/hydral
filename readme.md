# Hydral

[Homepage, with live demos](https://hydral.loyc.net) · [Manual](https://hydral.loyc.net/introduction)

A slim, multi-headed React UI toolkit: write components once, and choose a **head** at startup, which
renders them as plain HTML (`@loyc/hydral-html`), Material UI (`@loyc/hydral-html-mui`), React Native
(`@loyc/hydral-native`), a text terminal (`@loyc/hydral-tui`), or HTML with a 3D backdrop
(`@loyc/hydral-html-3d`, experimental).

**Size:** a sign-up form takes less than 10 KiB (minified and gzipped, not counting React) if the app imports
only the HTML widgets that the form uses, or about 42 KiB with all of them (`htmlHead`), as in the example
below. The manual shows [how to choose, and measured sizes](https://hydral.loyc.net/minimizing-bundle-size).

![One panel in two heads: with a 3D backdrop on the left, and in a terminal on the right](manual/static/heads.jpg)

**Try it in your terminal:** `npx @loyc/hydral-tui` (Node.js 22.12 or later) shows the widgets there, and which
keys, colors and mouse events your terminal supports. **In your browser:** the
[homepage](https://hydral.loyc.net) shows one panel in every head.

## Quick start

```sh
npm install @loyc/hydral @loyc/hydral-html
```

```tsx
import { c, e, initUi, m, useHeldState } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html'; // or htmlMuiHead, nativeHead, tuiHead...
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

[Get started](https://hydral.loyc.net/getting-started) shows more, and the
[component pages](https://hydral.loyc.net/components/editors) have live examples of every widget, in every
head.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says how to build Hydral and run its tests and demos.
[AGENTS.md](AGENTS.md) describes the parts of this repository, and [docs/design](docs/design) records why
they are as they are.

## License

Hydral's code is under the [MIT License](LICENSE). The icons that its widgets draw
(`@loyc/hydral/src/react/contracts/icons.ts`) are derived from Google's Material Icons and Material
Symbols under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
