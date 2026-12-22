---
title: Getting started
---

# Getting started

Install the core and a head:

```sh
npm install @loyc/hydra @loyc/hydra-html
```

Choose the head once, at startup, before rendering:

```tsx
import { initUi } from '@loyc/hydra/react';
import { htmlHead } from '@loyc/hydra-html';

initUi({ heads: htmlHead });
```

The rest of the app uses the widgets through the registries, and never mentions the head. The
examples in this manual leave out the call to `initUi`, since it is the only part that differs
between heads.

## Holders

An editor takes a **holder**: an object with `get()` and `set()`. It stands for the pair of `value`
and `onChange` props of other libraries. In a component, `useHeldState` makes one from React state:

```tsx demo
const volume = useHeldState(40);
return (
    <c.FlexCol gap={10}>
        <e.Slider label="Volume" value={volume} min={0} max={100}/>
        <m.Button onClick={() => volume.set(0)}>Mute</m.Button>
    </c.FlexCol>
);
```

## What needs React?

Components do: every head and `@loyc/hydra/react`. Two modules load without React installed, so that
models, tests and server code can use them:

- **`@loyc/hydra`**: holders and the `hold*` helpers, units, parsing and formatting of numbers and
  dates, validation messages, color conversions, and translation.
- **`@loyc/hydra/css`**: the style language, `StyleEngine`, and the compiler to CSS.

The HTML head and the experimental 3D head also work with Preact 10 and 11, if your bundler replaces
`react` and `react-dom` with `preact/compat`. The other heads need React itself.
