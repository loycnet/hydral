# Guidelines for library authors

This page is for authors of npm packages that contain Hydral widgets, or components made of them. The examples
come from an imaginary library called `acme-gauges`, which works in every head because it renders only registry
widgets (see [Head-neutral UI](head-neutral.md)).

## Make `@loyc/hydral` a peer dependency

An npm package can ask for other packages in two ways:

- **`dependencies`** says "I need this package, and I don't mind having my own copy". If the app uses another
  version of it, npm installs both versions, and each package gets the one that it asked for. That is fine for a
  package that only offers functions, such as a date library.
- **`peerDependencies`** says "I need this package, and I must use the same copy as the app". npm never installs a
  second copy to satisfy it. If the app's version doesn't suit your library, `npm install` stops with an error that
  names both versions (pnpm and Yarn may only warn).

Hydral must be a peer dependency because its widget registries, translations and React contexts are global within
one copy of it. Suppose that `acme-gauges` lists `"@loyc/hydral": "^0.6.0"` in `dependencies`, and an app uses
version 0.7:

```
node_modules/@loyc/hydral                            0.7, which the app sets up with initUi
node_modules/acme-gauges
node_modules/acme-gauges/node_modules/@loyc/hydral   0.6, which nobody sets up
```

The library's `<e.TextBox>` then throws "e.TextBox is missing: call initUi({ heads })", even though the app did call
`initUi`. Other problems are silent: for example, the library's editors ignore the app's `ReadOnlyContext`. With a
peer dependency, the author of the app finds out about the mismatch when installing. React is a peer dependency for
the same reason.

```json title="package.json of acme-gauges"
{
  "peerDependencies": {
    "@loyc/hydral": "^0.6.0",
    "react": ">=18"
  },
  "dependencies": {
    "acme-buttons": "^2.0.0"
  },
  "devDependencies": {
    "@loyc/hydral": "^0.6.0",
    "@loyc/hydral-html": "^0.6.0",
    "react": "^19.0.0"
  }
}
```

- `acme-buttons`, another library of Hydral widgets, is an ordinary dependency. It has its own peer dependency on
  Hydral, so everything still shares one copy of Hydral.
- The head is only a development dependency, for your tests and demos. The app chooses its own head.

## Don't call `initUi`

`initUi` belongs to the app, since its settings are global. If `acme-gauges` called `initUi({ translators: [...] })`,
it would remove the app's translators, and if it called `initUi({ heads: htmlHead })`, it would replace the widgets of
an app that uses Material UI. For the same reason, don't call `setTranslators`, `setLanguage` or
`setReactivityAdapter`. (Your tests and demos are apps, so they do call `initUi`.)

A library can add things without replacing the app's choices by calling `setRegistryDefaults`, `addDefaultStyles` and
`addDefaultTranslations`, which the next sections describe.

## Export your widgets, and register those that others could replace

Export every widget as an ordinary component. An app that wants yours in particular imports it, and nothing can
replace it:

```tsx
import { Gauge } from 'acme-gauges';

<Gauge value={0.4} label="Tank 7"/>
```

Also put a widget in a registry if its props are general enough that another library, a head or an app might offer
its own version. Use the plain name `m.Gauge`, not `m.AcmeGauge`, since the entry stands for any gauge that takes
these props:

```tsx title="src/Gauge.tsx"
import { c, m, reactive } from '@loyc/hydral/react';

export interface GaugeProps {
  /** From 0 to 1. */
  value: number;
  label: string;
}

export const Gauge = reactive(function Gauge({ value, label }: GaugeProps) {
  return (
    <c.FlexCol>
      <m.Span>{label}</m.Span>
      <m.ProgressBar value={value} aria-label={label}/>
    </c.FlexCol>
  );
});
```

```ts title="src/registerGauge.ts"
import { setRegistryDefaults } from '@loyc/hydral/react';
import type { ReactNode } from 'react';

import { Gauge, type GaugeProps } from './Gauge.js';

declare module '@loyc/hydral/react' {
  interface MiscComponents {
    /** Shows how full something is. */
    Gauge(props: GaugeProps): ReactNode;
  }
}

setRegistryDefaults({ m: { Gauge } });
```

Give the second module an entry point of its own, `acme-gauges/Gauge` (see the [package.json below](#many-phrases)).
Code that uses the registry entry imports it to register the gauge:

```tsx
import 'acme-gauges/Gauge';

<m.Gauge value={0.4} label="Tank 7"/>
```

Don't import `registerGauge.ts` in your main module. If you did, every app that imports anything from `acme-gauges`
would either bundle the gauge or, if the bundler left it out as unused, crash at `<m.Gauge>` although TypeScript
accepts it. This way, TypeScript reports `m.Gauge` as missing until the app imports `acme-gauges/Gauge`.

Now an app can replace the gauge everywhere, including in libraries that render `<m.Gauge>`, with
`initUi({ heads: [htmlHead, { m: { Gauge: MyGauge } }] })`. `setRegistryDefaults` never replaces an existing widget, so
if two libraries offer `m.Gauge`, the one imported first provides it unless the app chooses.

If you write another version of a widget that a library has already registered, import its props type
(`import type { GaugeProps } from 'acme-gauges'`) instead of declaring a different one, so that either version works
wherever `<m.Gauge>` appears. List that library in your `dependencies`, since your `.d.ts` files refer to it; importing
only types adds nothing to an app's bundle. If your props are too different for that, only export your component.

## Styles

If a style depends on nothing but your widget's props, put it in `style`. A style that apps should be able to change
belongs in `addDefaultStyles` instead, under a class with your library's name:

```tsx title="src/Badge.tsx"
import { addDefaultStyles } from '@loyc/hydral/css';
import { m, reactive } from '@loyc/hydral/react';

addDefaultStyles({
  '.acme-badge': {
    padding: '2px 8px',
    borderRadius: 8,
    backgroundColor: 'var(--h-accent, #0b63c5)',
    '&:hover': { opacity: 0.9 },
  },
});

export const Badge = reactive(function Badge({ text }: { text: string }) {
  return <m.Span class="acme-badge">{text}</m.Span>;
});
```

This works in every head, and an app can restyle the badge with
`m.installTheme({ '.acme-badge': { borderRadius: 0 } })`, because themes always beat default styles. Don't call
`m.installTheme` yourself: the last theme wins, so if your module loaded after the app installed its theme, yours would
override the app's. It also fails if your module loads before the app calls `initUi`.

One exception: neither default styles nor themes can change a property that Material UI's own CSS sets, such as the
padding of `m.Button` in `@loyc/hydral-html-mui`, because that CSS is in no cascade layer. There, a flat `style` or MUI's
theme can.

In the HTML heads, a compiler in the browser turns these styles into CSS. Whole heads such as `htmlHead` include it,
but an app that uses [partial heads](/minimizing-bundle-size#partial-heads) must add `Styles`, about 3 KiB, or your
widgets are unstyled and a warning in the console says why. So if a few properties are enough and apps needn't change
them, prefer flat properties in `style`, which need no compiler.

## Translations

What to do depends on how many phrases your widgets have of their own. Text that the app passes in props, such as
`label`, is the app's to translate.

### No phrases

Do nothing. The `Gauge` above shows only its `label`.

### A few phrases

Pass each phrase to `t()` while rendering, and add its translations with `addDefaultTranslations` in the same module:

```tsx title="src/EmptyButton.tsx"
import { addDefaultTranslations, t } from '@loyc/hydral';
import { m, reactive } from '@loyc/hydral/react';

addDefaultTranslations({
  'Empty the tank': { de: 'Tank leeren', fr: 'Vider le réservoir' },
});

export const EmptyButton = reactive(function EmptyButton({ onEmpty }: { onEmpty(): void }) {
  return <m.Button onClick={onEmpty}>{t('Empty the tank')}</m.Button>;
});
```

The app needs to do nothing: a user whose language is German sees "Tank leeren". The app can still change a
translation, because `t` asks the app's translators first (see [Translation](translation.md)).

Every app that uses the widget bundles these translations, but a few cost little: ten phrases in eight languages take
about 1 KB after compression.

### Many phrases

A hundred phrases in eight languages take about 10 KB, which an app that shows only English may not want. Bundlers
include whatever is imported, so the app can leave the translations out only if you offer an entry point that doesn't
import them. Put the translations in a module of their own, and offer the library both with and without it:

```ts title="src/translations.ts"
import { addDefaultTranslations } from '@loyc/hydral';

addDefaultTranslations({
  'Empty the tank': { de: 'Tank leeren', fr: 'Vider le réservoir' },
  // ...and the other phrases
});
```

```ts title="src/widgets.ts"
export * from './EmptyButton.js'; // without its call to addDefaultTranslations
export * from './Gauge.js';
```

```ts title="src/index.ts"
import './translations.js';

export * from './widgets.js';
```

```json title="package.json"
{
  "name": "acme-gauges",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    },
    "./Gauge": {
      "types": "./dist/registerGauge.d.ts",
      "default": "./dist/registerGauge.js"
    },
    "./without-translations": {
      "types": "./dist/widgets.d.ts",
      "default": "./dist/widgets.js"
    },
    "./translations": {
      "types": "./dist/translations.d.ts",
      "default": "./dist/translations.js"
    }
  },
  "sideEffects": [
    "./dist/index.js",
    "./dist/translations.js",
    "./dist/registerGauge.js"
  ]
}
```

- **`exports`** decides the names that apps see, so your files can have other names: `without-translations` is
  `widgets.js`.
- **`sideEffects`** lists the modules that do something when they are imported, besides defining what they export.
  Bundlers may drop unlisted modules whose exports are unused. For example, without the first two lines, webpack may
  drop the translations, and your phrases appear in English. `registerGauge.js` is there because it calls
  `setRegistryDefaults`.

An app gets all of your translations unless it opts out:

```ts
import { EmptyButton } from 'acme-gauges';                      // with translations
import { EmptyButton } from 'acme-gauges/without-translations'; // only English
```

An app that opts out can still provide the languages that it needs, with
`initUi({ heads: htmlHead, translators: [makeTranslator(itsOwnMap)] })`.

### If you use another library that has translations

Suppose that `acme-dashboard` uses `EmptyButton` of `acme-gauges`. If it imported it from `acme-gauges`, an app that
imports `acme-dashboard/without-translations` would still bundle the translations of `acme-gauges`, and could do
nothing about it. So import widgets from `without-translations`, and the translations in your own translations module:

```tsx title="src/Dashboard.tsx of acme-dashboard"
import { t } from '@loyc/hydral';
import { c, m, reactive } from '@loyc/hydral/react';
import { EmptyButton } from 'acme-gauges/without-translations';

export const Dashboard = reactive(function Dashboard({ onEmpty }: { onEmpty(): void }) {
  return (
    <c.FlexCol>
      <m.Heading level={2}>{t('Overview')}</m.Heading>
      <EmptyButton onEmpty={onEmpty}/>
    </c.FlexCol>
  );
});
```

```ts title="src/translations.ts of acme-dashboard"
import 'acme-gauges/translations';

import { addDefaultTranslations } from '@loyc/hydral';

addDefaultTranslations({ 'Overview': { de: 'Übersicht', fr: 'Vue d’ensemble' } });
```

Now `acme-dashboard` brings along both sets of translations, `acme-dashboard/without-translations` brings neither, and
the app needn't know that `acme-gauges` exists.

If you have too few phrases to offer `without-translations` yourself, or the library that you use doesn't offer it,
import that library as usual.

### Phrases with two meanings

All libraries share one table of default translations. If "Open" is a command in your library and a state in another
("the valve is open"), the translations differ, and one would replace the other. Give such a phrase a key, which `t`
looks up first:

```ts
addDefaultTranslations({ 'acme-gauges.open': { de: 'Öffnen', fr: 'Ouvrir' } });

t('Open', undefined, 'acme-gauges.open');
```
