# Translation

The widgets show a few phrases of their own: the buttons of a `MessageBox` question ("OK",
"Cancel", "Yes", "No"), the "(None)" option of a Select, "Search" and "No matches" in a searchable
Select, errors of number editors such as "Please enter a number", and names that screen readers
announce, such as "More information" (an InfoTip) and "Scroll vertically" (a scroll bar). They pass
each phrase, in English, to `t()` from `@loyc/hydral` when they render, and `t()` asks the
*translators* you installed for it in the user's language, then the *default translations* that heads
and libraries added.

The translation API has three layers, and you can use any of them without the ones after it:

1. **`t` and translators** work with any translation system: i18next, your app's own, or Hydral's.
2. **Helpers** (`fillPlaceholders`, `choosePlural`, `chooseLanguage`) are useful with any system.
3. **TranslationMaps** are Hydral's own small translation system, in which `widgetTranslations`
   translates the widgets' phrases into German, Spanish, French, Japanese, Korean, Portuguese,
   Russian and Chinese.

Everything here comes from `@loyc/hydral`, which does not need React.

## 1. `t` and translators

```ts
type PhraseValues = Record<string, unknown>;
type Translator = (untranslated: string | '', values: PhraseValues | undefined, key: string | undefined)
    => string | undefined;
function t(untranslated: string | '', values?: PhraseValues, key?: string): string;
function setTranslators(...translators: Translator[]): void;
function getLanguage(): string;
function setLanguage(language: string): void;
```

A phrase may have `{name}` placeholders, which `values` fills: `t('The minimum is {min}', { min:
5 })` gives "The minimum is 5" when no translator translates it. A `key` is optional; it lets a
system that looks phrases up by key find them. Code that knows only keys can pass '' as the
untranslated text: `t('', undefined, 'menu.open')`.

A `Translator` returns finished text, with its placeholders filled. `t` asks each translator in
order and returns the first answer that is not

- undefined,
- the untranslated text, either as given or with its placeholders filled, or
- the key.

After the translators, it asks the default translations (see section 4) in the same way.
If nothing gives such an answer, `t` returns the untranslated text with its placeholders
filled (or, if the untranslated text is '', the key). The skipping rule lets a system that falls
back to English, or to the key, sit anywhere in the chain unchanged: when it does not know a phrase,
the next translator gets a chance.

Install translators with `setTranslators(...)`, or with the `translators` setting of `initUi()`
(from `@loyc/hydral/react`), which calls `setTranslators` with them in the order given. Providing
`translators` replaces the earlier translators; `translators: []` clears them. Omitting the setting
keeps the earlier translators.

`setLanguage` sets the user's language, a BCP 47 code, and `getLanguage` gets it. Until
`setLanguage` is called, it is the default language of `Intl`: the browser's, or outside a
browser, the OS's or device's. The default translations use it, and so does a translator from
`makeTranslator` that is not given a `language` argument. Other code can use it to adapt
in other ways, e.g. an LLM's system prompt. It is not the locale of numbers, which stays the
browser's. `initUi`'s `language` setting calls `setLanguage` before installing translators.

```ts
initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter, language,
         translators: [makeTranslator(appTranslations)] });
```

### Plugging in another translation system

A system whose translation function already has the shape of a `Translator` plugs in unchanged.
For example, Strataq's `t(english, values, key)` falls back to English when it lacks a phrase, so
the default translations then translate the widgets' phrases:

```ts
initUi({ heads: htmlHead, language: 'de', translators: [strataqT] });
```

Other systems need a lambda. i18next looks phrases up by key, and returns `defaultValue` (with
its placeholders filled) when it lacks one:

```ts
initUi({ heads: htmlHead, language: i18next.language, translators: [
    (untranslated, values, key) => i18next.t(key ?? untranslated, { ...values, defaultValue: untranslated }),
] });
```

When i18next lacks a phrase, it returns the untranslated text unchanged (it marks placeholders
as `{{name}}` by default, so it leaves `{name}` alone), which `t` skips. To write i18next's own
translations with Hydral's placeholders, set its `interpolation` option's `prefix` and `suffix` to
`{` and `}`.

A translator that always answers does so typically with the English text for phrases it does not
know, which `t` skips; but if it answers in some other way (with a "[missing]" marker, say), the
translators after it and the default translations never get a turn. Wrap such a translator so that
it returns undefined.

### Changing the language

`t` is called when a widget renders, so a widget shows text in the language of the moment only
after it re-renders. Installing different translators re-renders nothing. To change the language
while the app runs, either remount the app (or reload the page), or make the widgets notice: for
example, a translator that reads the language from a MobX holder makes `reactive()` widgets
(with `mobxReactivityAdapter` installed) that called `t` re-render when the language changes:

```ts
import { observable, runInAction } from 'mobx';

const language = observable.box('en');
initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter, language: 'en', translators: [() => {
    language.get();
    return undefined; // lets the default translations answer
}, makeTranslator(appTranslations)] });
// Later: widgets that called t() re-render in German
setLanguage('de'); // which translators use, unless they were made for another language
runInAction(() => language.set('de'));
```

A message that was made while another language was in effect, such as a question already shown
in a `MessageBox` or a parse error already shown under a field, keeps its text.

## 2. Helpers for any translation system

```ts
function fillPlaceholders(text: string, values?: PhraseValues): string;
function choosePlural(language: string, count: number,
                      forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }): string;
function chooseLanguage(preferred: readonly string[], available: readonly string[]): string | undefined;
function splitLanguageCode(language: string): string[];
```

- `fillPlaceholders` replaces each `{name}` with `String(values[name])`, so null shows as "null".
  A name missing from `values` (by `name in values`) stays as written, while a value that is
  present but undefined shows as "undefined".
- `choosePlural` picks a form by the language's plural rules (`Intl.PluralRules`, cached per
  language), or `other` if the form for `count` is missing. In Russian, 1 file is `one`, 3 files
  `few` and 5 files `many`; in French, 0 is `one`:
  ```ts
  choosePlural('ru', n, { one: '{n} файл', few: '{n} файла', many: '{n} файлов', other: '{n} файла' })
  ```
- `chooseLanguage` picks the first of the user's languages (BCP 47 tags, best first, such as
  `navigator.languages`) that `available` has, ignoring case; 'de-AT' matches 'de':
  ```ts
  const language = chooseLanguage(navigator.languages, ['en', 'de', 'fr']) ?? 'en';
  ```
- `splitLanguageCode` gives a language code and, if it has subtags, its base language:
  `['de-AT', 'de']`, or `['de']`.

## 3. TranslationMaps

```ts
type Translation = string | ((values: PhraseValues) => string);
type TranslationMap = Record<string, Partial<Record<string, Translation>>>;
function makeTranslator(map: TranslationMap, language?: string): Translator;
function mergeTranslationMaps(maps: readonly TranslationMap[]): TranslationMap;
function addDefaultTranslations(map: TranslationMap): void;
const widgetTranslations: TranslationMap;
```

A `TranslationMap` holds the translations of each phrase (or key) by language:
`{ Cancel: { de: 'Abbrechen', fr: 'Annuler' } }`. A translation is text with `{name}`
placeholders, or a function of the values, for plurals and the like; `makeTranslator` fills the
placeholders in a function's result too. English is looked up like any language, so an `en`
entry can improve on the untranslated text:

```ts
export const appTranslations: TranslationMap = {
    'Also stop {n} running subagent(s)?': {
        en: ({ n }) => n === 1 ? 'Also stop the running subagent?' : 'Also stop the {n} running subagents?',
        de: ({ n }) => n === 1 ? 'Auch den laufenden Subagenten stoppen?' : 'Auch die {n} laufenden Subagenten stoppen?',
        ru: ({ n }) => choosePlural('ru', Number(n), {
            one: 'Также остановить {n} работающего субагента?',
            other: 'Также остановить {n} работающих субагентов?',
        }),
    },
};
```

Write translation files in TypeScript (or JavaScript), not JSON, so that function translations
work. One map can hold every language, as `widgetTranslations` does, or you can keep a map per
language and merge them.

`makeTranslator(map, language?)` makes a translator that looks a phrase up by its key, if given,
then by its untranslated text, in `language` and then in its base language ('de-AT', then 'de').
Without a `language`, it uses the current language (`getLanguage()`) each time it is asked. It
returns undefined if the map lacks the phrase, so that the next translator can try.

`mergeTranslationMaps(maps)` merges maps phrase by phrase and language by language; later maps
win. To change some of the widgets' translations, put yours in a translator, since `t` asks
translators first:

```ts
const translations = mergeTranslationMaps([appTranslations, { Cancel: { de: 'Abbruch' } }]);
initUi({ heads: htmlHead, language, translators: [makeTranslator(translations)] });
```

`widgetTranslations` translates the phrases that the widgets of the heads pass to `t()`, into de, es,
fr, ja, ko, pt, ru and zh. The date, time and color editors have their own maps, `dateTranslations`
and `colorTranslations`, which they add with `addDefaultTranslations` when imported. (So does the
terminal head, which has its own `ColorWheel` and `ColorBar`.) An app that calls `parseDateInput`
without such an editor can add `dateTranslations` itself. A test checks that the three maps have exactly the
phrases passed to `t()`, so a widget that shows a new phrase must add it to one of them. Keep phrases
short: each word is bundled in nine languages.

## 4. Default translations

`addDefaultTranslations(map)` merges a library's map into one table, which `t` asks last. (The last
map added wins, and keys are looked up before untranslated text, across all the maps.) So an app
gets the translations of every library without mentioning them, even of libraries that its libraries
use. Bundlers include what is imported, so an app can opt out only by importing something else:

- A library with many phrases offers `my-library/without-translations`; see "Writing components for
  libraries" in the manual.
- Whole heads add `widgetTranslations` in `setUp`. `htmlHeadWithoutTranslations` and
  `htmlLazyHeadWithoutTranslations` do not. They are in modules of their own because bundlers keep
  the spread in `htmlHead`, and the table with it. The other heads have no such variant, since the
  table is small beside MUI, Three.js or React Native.
- The partial heads and individual widgets of `@loyc/hydral-html` do not add it, so that a small form
  stays under 10 KiB. The partial head `Translations` does.

`setDefaultTranslator` connects this table to `t`, so that apps without default translations do not
bundle the code that looks them up.
