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
import { holdTree, makeReactiveState, Unit } from '@loyc/hydral';
import { c, e, m, reactive } from '@loyc/hydral/react';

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
const t = holdTree(tank); // a holder for each property

export const TankForm = reactive(function TankForm() {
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

For a form like this one, install a reactivity adapter, so that the form renders again when the model changes. Call
`initUi({ heads: htmlHead, reactivity: simpleReactivityAdapter })`, or use `mobxReactivityAdapter` (see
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

The packages contain only ES modules. Most bundlers, browsers' import maps and Vitest need no configuration for them,
and Node.js 20.19, 22.12 and later can also load them with `require`.

If you use Parcel, put `"@parcel/resolver-default": { "packageExports": true }` in your package.json.

If you use Jest, which runs CommonJS by default, tell it to have Babel convert the packages:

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

Put Babel's configuration in `babel.config.js`, not `.babelrc`, which Babel does not apply to packages.

## What needs React?

Components do: every head and `@loyc/hydral/react`. Two modules load without React installed, so that
models, tests and server code can use them:

- **`@loyc/hydral`**: holders and the `hold*` helpers, units, parsing and formatting of numbers and
  dates, validation messages, color conversions, translation, and `makeReactiveState`.
- **`@loyc/hydral/css`**: the style language, `StyleEngine`, and the compiler to CSS.

To use Preact 10 or 11 instead of React, configure your bundler to replace `react` and `react-dom` with
`preact/compat`. This works with the HTML head and the experimental 3D head. The other heads need React itself.
