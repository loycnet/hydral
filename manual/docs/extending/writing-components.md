# Writing Components for Libraries

This page is for authors of npm packages that contain components made of Hydral widgets. (For components that stay in
your own app, only the first section matters.) The examples come from an imaginary library called `acme-gauges`.

To implement Hydral's widgets for another platform or design system, see [Building heads](building-heads.md) instead.

## Write components that work in every head

```tsx title="src/LevelEditor.tsx"
import { Unit, type ReadOnlyHolder } from '@loyc/hydral';
import { c, e, reactive } from '@loyc/hydral/react';

const percent = new Unit('%', 100, { decimals: 0 });

export interface LevelEditorProps {
  /** From 0 to 1. */
  value: ReadOnlyHolder<number>;
  label: string;
}

export const LevelEditor = reactive(function LevelEditor({ value, label }: LevelEditorProps) {
  return (
    <c.FlexCol gap={8}>
      <e.Slider label={label} value={value} min={0} max={1} unit={percent}/>
      <e.NumberBox label="Exact level" value={value} min={0} max={1} unit={percent}/>
    </c.FlexCol>
  );
});
```

- **Render widgets from the registries `e`, `c`, `m` and `s`**, not HTML elements, which crash in React Native. If you
  need HTML, wrap it in `<c.Html fallback={...}>`. See [Head-neutral UI](../guides/head-neutral.md).
- **Look widgets up when you render**, as `<e.Slider>` does. Don't write `const { Slider } = e` at the top of a module:
  your library usually loads before the app calls `initUi`, so you would get a stub that throws an error.
- **Wrap each component in `reactive()`**, so that it re-renders when reactive state that it reads changes, whichever
  [reactivity adapter](../guides/validation-units-reactivity.md#reactivity) the app uses.
- **If a component edits something, take a holder** as a prop named `value`, as Hydral's editors do, and pass it on.
  Declare it as a `ReadOnlyHolder`, so that apps can also pass a holder without `set`, which makes the editors
  read-only.
- **Don't use props of one head**, such as `htmlInput`, since other heads ignore them. To have TypeScript reject them,
  don't import any head in the code that you publish.
- **Test your components in more than one head**, in separate test modules. The terminal head is convenient, since
  tests can [read the screen as text](../why-hydral-is-awesome.md#test-a-screen-as-text).

## Make `@loyc/hydral` a peer dependency

An npm package can ask for other packages in two ways:

- **`dependencies`** says "I need this package, and I don't mind having my own copy". If the app uses another
  version of it, npm installs both versions, and each package gets the one that it asked for. That is fine for a
  package that only offers functions, such as a date library.
- **`peerDependencies`** says "I need this package, and I must use the same copy as the app". npm never installs a
  second copy to satisfy it. If the app's version doesn't suit your library, `npm install` stops with an error that
  names both versions (pnpm and Yarn may only warn).

List Hydral in `peerDependencies`, because its widget registries, translations and React contexts are global within
one copy of it. Suppose that `acme-gauges` lists `"@loyc/hydral": "^0.6.0"` in `dependencies`, and an app uses
version 0.7:

```
node_modules/@loyc/hydral                            0.7, which the app sets up with initUi
node_modules/acme-gauges
node_modules/acme-gauges/node_modules/@loyc/hydral   0.6, which nobody sets up
```

The library's `<e.Slider>` then throws "e.Slider is missing: call initUi({ heads })", even though the app did call
`initUi`. Other problems are silent: for example, the library's editors ignore the app's `ReadOnlyContext`. With a
peer dependency, the author of the app finds out about the mismatch when installing. List React there for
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

- List other libraries of Hydral widgets that you use, such as `acme-buttons`, in `dependencies`. They have their own
  peer dependency on Hydral, so everything still shares one copy of it.
- List heads only in `devDependencies`, for your tests and demos. The app chooses its own head.

## Don't call `initUi`

`initUi` belongs to the app, since its settings are global. If `acme-gauges` called `initUi({ translators: [...] })`,
it would remove the app's translators, and if it called `initUi({ heads: htmlHead })`, it would replace the widgets of
an app that uses Material UI. For the same reason, don't call `setTranslators`, `setLanguage` or
`setReactivityAdapter`. (Your tests and demos are apps, so they do call `initUi`.)

Instead, call `setRegistryDefaults`, `addDefaultStyles` and `addDefaultTranslations`, which the next sections describe.
They add things without replacing the app's choices.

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

Give the second module an entry point of its own, `acme-gauges/Gauge` (see the [package.json below](#many-phrases)),
and tell your users to import it before they use the registry entry:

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

- Put a style in the `style` prop if it depends on your widget's props, or if apps needn't change it.
- Put a style in `addDefaultStyles` if apps should be able to change it. Use a class that starts with your library's
  name:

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

Default styles work in every head, and an app can restyle the badge with
`installTheme({ '.acme-badge': { borderRadius: 0 } })`, because themes always beat default styles.

Don't call `installTheme` in a library. The last theme wins, so if your module loaded after the app installed its
theme, yours would override the app's. It also fails if your module loads before the app calls `initUi`.

To change a property that Material UI's own CSS sets, such as the padding of `m.Button` in `@loyc/hydral-html-mui`, use
flat properties in `style`. Neither default styles nor Hydral themes can change it, because MUI's CSS is in no cascade
layer. (Apps can also use MUI's theme.)

If you call `addDefaultStyles`, tell your users that apps with [partial heads](/minimizing-bundle-size#partial-heads)
must add the partial head `Styles` (about 3 KiB). It has the compiler that turns these styles into CSS in the browser.
Without it, your widgets are unstyled, and a warning in the console says why. Whole heads such as `htmlHead` include
the compiler, and flat properties in `style` don't need it.

## Translations

Your users expect your widgets in their language without any setup, as Hydral's are. Translate the phrases that your
widgets contain. Leave text that the app passes in props, such as `label`, to the app. What to do depends on how many
phrases you have.

### No phrases

Do nothing. For example, the `Gauge` above shows only its `label`. If you can turn a phrase into a prop, do so.

### A few phrases

Pass each phrase, in English, to `t()` while rendering, and add its translations with `addDefaultTranslations` in the
same module. Don't call `t()` at the top level of a module, where it would run before the app chooses its language.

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

A user whose language is German now sees "Tank leeren", and the app needs to do nothing. The app can still
[change a translation](../guides/translation.md#change-or-add-translations-of-the-widgets-phrases), because `t` asks the
app's translators first. Every app that uses the widget bundles these translations, but ten phrases in eight languages
take only about 1 KB after compression.

If a phrase contains a value, use a placeholder. If its form depends on a number, write a function of the values, and
call `choosePlural` for languages that have more than two forms:

```ts
import { addDefaultTranslations, choosePlural, t } from '@loyc/hydral';

addDefaultTranslations({
  'Empty {name}': { de: '{name} leeren', fr: 'Vider {name}' },
  '{n} tank(s)': {
    en: ({ n }) => n === 1 ? '1 tank' : '{n} tanks',
    de: ({ n }) => n === 1 ? '1 Tank' : '{n} Tanks',
    ru: ({ n }) => choosePlural('ru', Number(n), {
      one: '{n} бак', few: '{n} бака', many: '{n} баков', other: '{n} бака',
    }),
  },
});

t('Empty {name}', { name }); // "Tank 7 leeren"
t('{n} tank(s)', { n: 3 });  // "3 Tanks"
```

### Many phrases

A hundred phrases in eight languages take about 10 KB, so let apps that show only English leave them out. Bundlers
include whatever is imported, so offer an entry point that doesn't import the translations. Put the translations in a
module of their own, and offer the library both with and without it:

```ts title="src/translations.ts"
import { addDefaultTranslations } from '@loyc/hydral';

addDefaultTranslations({
  'Empty the tank': { de: 'Tank leeren', fr: 'Vider le réservoir' },
  // ...and the other phrases
});
```

If a phrase has an `en` entry, such as the plural rule of `'{n} tank(s)'` above, leave that entry in the widget's module,
in an `addDefaultTranslations` call of its own. Otherwise apps that leave the translations out show "3 tank(s)".

```ts title="src/widgets.ts"
export * from './EmptyButton.js'; // without its German and French translations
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

- In **`exports`**, list the entry points under the names that apps should import. Your files can have other names:
  here, `without-translations` is `widgets.js`.
- In **`sideEffects`**, list each module that does something when it is imported, besides defining what it exports.
  Bundlers may drop modules that you don't list if their exports are unused. For example, without the first two lines, webpack may
  drop the translations, and your phrases appear in English. `registerGauge.js` is there because it calls
  `setRegistryDefaults`.

Tell your users about the choice. An app gets all of your translations unless it opts out:

```ts
import { EmptyButton } from 'acme-gauges';                      // with translations
import { EmptyButton } from 'acme-gauges/without-translations'; // only English
```

An app that opts out can still [provide translations of its own](../guides/translation.md#translate-your-apps-phrases).

### If you use another library that has translations

Import that library's widgets from its `without-translations`, and import its translations in your own translations
module. For example, suppose that `acme-dashboard` uses `EmptyButton` of `acme-gauges`:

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
the app needn't know that `acme-gauges` exists. If `Dashboard.tsx` imported from `acme-gauges` instead, every app would
bundle the translations of `acme-gauges`, even with `acme-dashboard/without-translations`.

If you have too few phrases to offer `without-translations` yourself, or the library that you use doesn't offer it,
import that library as usual.

### Phrases with two meanings

If a phrase could mean something else in another library, give it a key that starts with your library's name. All
libraries share one table of default translations, so if "Open" is a command in your library and a state in another
("the valve is open"), one translation would otherwise replace the other. `t` looks up the key first:

```ts
addDefaultTranslations({ 'acme-gauges.open': { de: 'Öffnen', fr: 'Ouvrir' } });

t('Open', undefined, 'acme-gauges.open');
```
