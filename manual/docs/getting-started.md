---
title: Getting started
---

# Getting started

Install the core and a head:

```sh
npm install @loyc/hydral @loyc/hydral-html
```

Choose the head once, at startup, before rendering:

```tsx
import { initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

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

For a [validated form with local state or nested properties](guides/holders.md#a-form-with-validation),
see the holders guide.

A form for a model object, with units, takes a line or a few for each field:

```tsx
import { holdProps, Unit } from '@loyc/hydral';
import { c, e, m, makeReactiveState, reactive } from '@loyc/hydral/react';

const cubicMeters = new Unit('m³', 1, { decimals: 2 });
const liters = new Unit('L', 1000, { decimals: 0 });
const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });

class Tank {
  name = 'Tank 7';
  volume = 1.5;         // stored in m³
  temperature = 293.15; // stored in K
  fillPercent = 40;
  shape: 'cylinder' | 'sphere' | 'box' = 'cylinder';
  alarms = true;
  units: Unit = liters;
}

const tank = makeReactiveState(new Tank());

export const TankForm = reactive(function TankForm() {
  const t = holdProps(tank, [
    'name', 'volume', 'temperature', 'fillPercent', 'shape', 'alarms', 'units',
  ]);
  return (
    <c.FlexCol gap={10}>
      <e.TextBox label="Name" value={t.name} tooltip="Shown on the site map"/>
      <e.NumberBox
        label="Volume" value={t.volume} unit={t.units.get()} min={0}
        atEnd={
          <e.Select value={t.units} list={[liters, cubicMeters]}
                    getLabel={u => u.suffix} labelPlacement="none" label="Volume unit"/>
        }/>
      <e.NumberBox label="Temperature" value={t.temperature} unit={celsius} step={0.5}/>
      <e.Slider label="Fill level" value={t.fillPercent} min={0} max={100} unit="%"/>
      <e.RadioGroup label="Shape" value={t.shape} list={['cylinder', 'sphere', 'box'] as const}/>
      <e.Switch label="Alarms" value={t.alarms}/>
      <c.FlexRow>
        <m.Button primary onClick={() => console.log(tank)}>Save</m.Button>
      </c.FlexRow>
    </c.FlexCol>
  );
});
```

This one needs a reactivity adapter, so that the form renders again when the model changes:
`initUi({ heads: htmlHead, reactivity: simpleReactivityAdapter })`, or `mobxReactivityAdapter` (see
[Reactivity](guides/validation-units-reactivity.md#reactivity)).

## The other heads

```sh
npm install @loyc/hydral @loyc/hydral-html-mui @mui/material @emotion/react @emotion/styled
npm install @loyc/hydral @loyc/hydral-html-3d    # experimental
npm install @loyc/hydral @loyc/hydral-native react-native-svg   # React Native >= 0.82
npm install @loyc/hydral @loyc/hydral-tui        # terminal, also over SSH (Node.js >= 22.12, React >= 19.3)
```

Give `initUi` the head `htmlMuiHead`, `html3dHead`, `nativeHead` or `tuiHead`. Then render your component as usual:
with `createRoot` in a browser, as the root component in React Native, or in a terminal with
`await renderTui(<TankForm/>, { input: process.stdin, output: process.stdout })`.

To see what a terminal supports, and which keys and mouse events it sends to apps, run the terminal inspector
there: `npx @loyc/hydral-tui`. With `--colors 16`, it shows how the widgets look in a terminal with 16 colors, and
`--report` prints what the terminal supports, for a bug report.

Optional packages: `@loyc/hydral-icons` (the 1,000 most popular Material icons), `@loyc/hydral-icons-more` (3,233
more), and `mobx` with `mobx-react-lite` for `@loyc/hydral/mobx`. [Packages](packages.md) lists every module.

## Modules

The packages contain only ES modules. Bundlers and browsers' import maps take them as they are (but Parcel needs
`"@parcel/resolver-default": { "packageExports": true }` in your package.json), and Node.js 20.19, 22.12 and later
can also load them with `require`. Vitest needs no configuration. Jest runs CommonJS by default, so
have Babel convert the packages, which Jest does not do for packages unless you ask it to:

```js title="jest.config.js"
module.exports = {
    testEnvironment: 'jsdom', // from the package jest-environment-jsdom
    transformIgnorePatterns: ['/node_modules/(?!@loyc/)'],
};
```

```js title="babel.config.js"
module.exports = {
    presets: [
        ['@babel/preset-env', { targets: { node: 'current' } }],
        ['@babel/preset-react', { runtime: 'automatic' }],
        '@babel/preset-typescript',
    ],
};
```

Babel's configuration must be in `babel.config.js`, since Babel does not apply a `.babelrc` to packages.

## What needs React?

Components do: every head and `@loyc/hydral/react`. Two modules load without React installed, so that
models, tests and server code can use them:

- **`@loyc/hydral`**: holders and the `hold*` helpers, units, parsing and formatting of numbers and
  dates, validation messages, color conversions, and translation.
- **`@loyc/hydral/css`**: the style language, `StyleEngine`, and the compiler to CSS.

The HTML head and the experimental 3D head also work with Preact 10 and 11, if your bundler replaces
`react` and `react-dom` with `preact/compat`. The other heads need React itself.
