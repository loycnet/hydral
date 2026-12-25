# Translation

Hydral widgets display a small set of built-in English phrases — such as `"Cancel"` in `MessageBox`,
`"(None)"` in `e.Select`, `"Please enter a number"` under `e.NumberBox`, and screen-reader labels
such as `"More information"`. Every phrase goes through `t()` from `@loyc/hydral` when the widget
renders.

The heads include translations of these phrases into German, Spanish, French, Japanese, Korean,
Portuguese, Russian and Chinese, and widget libraries can include translations of theirs. So the
widgets speak the user's language without any setup. By default, that is the browser's language (or
outside a browser, that of the OS or device). To choose another, use the `language` setting:

```ts
initUi({ heads: htmlHead, language: 'en' }); // for an app that shows only English
```

To leave these translations out of your bundle, see
[Minimizing bundle size](/minimizing-bundle-size#leaving-out-translations). To translate your app's own phrases, or change
the translations of the widgets', read on.

The translation API is organized into three layers.

## 1. `t` and translators (for any translation system)

A `Translator` is a function `(untranslated, values, key) => string | undefined`. Calling
`t(untranslated, values?, key?)` asks the installed translators in order and skips any result that
is `undefined` or merely repeats the untranslated text (with or without its `{name}` placeholders
filled) or the key. Next, it tries the default translations that heads and libraries include. If
there is still no translation, `t()` fills the placeholders in `untranslated`.

Because fallback answers are skipped automatically, third-party libraries such as i18next plug in
directly through `initUi()`:

```ts
import type { Translator } from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

// Example adapter for a third-party i18n function (such as i18next.t):
declare const i18next: { t(key: string, options: Record<string, unknown>): string };

const i18nextTranslator: Translator = (untranslated, values, key) =>
  i18next.t(key ?? untranslated, { ...values, defaultValue: untranslated });

initUi({
  heads: htmlHead,
  language: 'de',
  translators: [i18nextTranslator],
});
```

`t()` stops at the first translator that gives a different text. So if a translator answers phrases
that it doesn't know with something else, such as `"[missing]"`, make it return `undefined` for them,
or the default translations never get a turn.

## 2. Helpers (for any translation system)

`@loyc/hydral` exports standalone helpers you can use with any translation backend:

- `fillPlaceholders(text, values)` replaces `{name}` placeholders.
- `choosePlural(language, count, forms)` selects a plural form via `Intl.PluralRules`.
- `chooseLanguage(preferred, available)` picks the best matching locale (for example, from
  `navigator.languages`).

## 3. `TranslationMap`

Hydral's own `TranslationMap` stores translations keyed by phrase and then by language code. Each
entry is either a string or a function of `values`, so translation files are plain TypeScript
rather than JSON.

- `makeTranslator(map, language?)` creates a `Translator` from a map. Region tags such as
  `'de-AT'` fall back to `'de'`; omitting `language` follows `setLanguage()`.
- `mergeTranslationMaps([...])` combines multiple maps.
- `addDefaultTranslations(map)` is for [libraries](library-author-guidelines.md#translations): it adds
  a map that `t()` tries after the app's translators.
- `widgetTranslations` is the map of Hydral's own phrases, which the heads add this way.

```ts
import { makeTranslator, type TranslationMap } from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

const appTranslations: TranslationMap = {
  'Delete {n} file(s)?': {
    en: ({ n }) => (n === 1 ? 'Delete the file?' : 'Delete {n} files?'),
    de: ({ n }) => (n === 1 ? 'Die Datei löschen?' : '{n} Dateien löschen?'),
  },
  'Cancel': { de: 'Abbruch' }, // instead of Hydral's translation
};

initUi({
  heads: htmlHead,
  language: 'de',
  translators: [makeTranslator(appTranslations)],
});
```

## Switching languages at runtime

Calling `setLanguage()` or `initUi({ language })` does not automatically re-render mounted widgets.
To switch languages live without remounting, install a reactive adapter (`simpleReactivityAdapter`
or `mobxReactivityAdapter`), keep the active language in one of its boxes or a MobX observable, and read it in
a translator, so that `reactive()` widgets that show a phrase re-render when it changes:

```ts
import { setLanguage } from '@loyc/hydral';
import { initUi, simpleReactivityAdapter } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

// Not box('en'), which would not be reactive until initUi has installed the adapter
const language = simpleReactivityAdapter.box('en');
const watchLanguage = () => {
  language.get();
  return undefined; // lets the other translators and the default translations answer
};
initUi({ heads: htmlHead, reactivity: simpleReactivityAdapter, language: 'en', translators: [watchLanguage] });

function switchLanguage(next: string) {
  setLanguage(next); // first, since the default translations use it when the widgets re-render
  language.set(next);
}
```

See [docs/design/translation.md](https://github.com/loycnet/hydral/blob/master/docs/design/translation.md) for design details and edge cases.
