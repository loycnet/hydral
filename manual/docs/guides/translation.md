# Translation

Hydral widgets display a small set of built-in English phrases — such as `"Cancel"` in `MessageBox`,
`"(None)"` in `e.Select`, `"Please enter a number"` under `e.NumberBox`, and screen-reader labels
such as `"More information"`. Every phrase goes through `t()` from `@loyc/hydral` when the widget
renders.

The translation API is organized into three layers.

## 1. `t` and translators (for any translation system)

A `Translator` is a function `(untranslated, values, key) => string | undefined`. Calling
`t(untranslated, values?, key?)` asks the installed translators in order and skips any result that
is `undefined` or merely repeats the untranslated text (with or without its `{name}` placeholders
filled) or the key. If no translator returns a translation, `t()` fills the placeholders in
`untranslated`.

Because fallback answers are skipped automatically, third-party libraries such as i18next plug in
directly through `initUi()`:

```ts
import { makeTranslator, widgetTranslations, type Translator } from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

// Example adapter for a third-party i18n function (such as i18next.t):
declare const i18next: { t(key: string, options: Record<string, unknown>): string };

const i18nextTranslator: Translator = (untranslated, values, key) =>
  i18next.t(key ?? untranslated, { ...values, defaultValue: untranslated });

initUi({
  heads: htmlHead,
  language: 'de',
  translators: [makeTranslator(widgetTranslations), i18nextTranslator],
});
```

Put Hydral's `makeTranslator(widgetTranslations)` before a third-party translator that always
returns a string, because `t()` stops at the first translator that gives a real translation.

## 2. Helpers (for any translation system)

`@loyc/hydral` exports standalone helpers you can use with any translation backend:

- `fillPlaceholders(text, values)` replaces `{name}` placeholders.
- `choosePlural(language, count, forms)` selects a plural form via `Intl.PluralRules`.
- `chooseLanguage(preferred, available)` picks the best matching locale (for example, from
  `navigator.languages`).

## 3. `TranslationMap` and `widgetTranslations`

Hydral's own `TranslationMap` stores translations keyed by phrase and then by language code. Each
entry is either a string or a function of `values`, so translation files are plain TypeScript
rather than JSON.

- `makeTranslator(map, language?)` creates a `Translator` from a map. Region tags such as
  `'de-AT'` fall back to `'de'`; omitting `language` follows `setLanguage()`.
- `mergeTranslationMaps([...])` combines multiple maps.
- `widgetTranslations` translates Hydral's built-in widget phrases into eight languages:
  `de`, `es`, `fr`, `ja`, `ko`, `pt`, `ru`, and `zh`.

```ts
import {
  makeTranslator, mergeTranslationMaps, widgetTranslations, type TranslationMap,
} from '@loyc/hydral';
import { initUi } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

const appTranslations: TranslationMap = {
  'Delete {n} file(s)?': {
    en: ({ n }) => (n === 1 ? 'Delete the file?' : 'Delete {n} files?'),
    de: ({ n }) => (n === 1 ? 'Die Datei löschen?' : '{n} Dateien löschen?'),
  },
};

initUi({
  heads: htmlHead,
  language: 'de',
  translators: [makeTranslator(mergeTranslationMaps([widgetTranslations, appTranslations]))],
});
```

## Switching languages at runtime

Calling `setLanguage()` or `initUi({ language })` does not automatically re-render mounted widgets.
To switch languages live without remounting, install a reactive adapter (`simpleReactivityAdapter`
or `mobxReactivityAdapter`), keep the active language in a `box()` or MobX observable, and have
your translator read that observable so `reactive()` widgets re-render when it changes.

See [docs/design/translation.md](https://github.com/loycnet/hydral/blob/master/docs/design/translation.md) for design details and edge cases.
