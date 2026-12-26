# Translation

This page tells app developers how to choose the app's language and translate its text. If you write a widget
library, see [Translating a library](../extending/writing-components.md#translations). If you write a head, see
[Translating a head](../extending/building-heads.md#translate-the-heads-phrases).

Hydral's widgets show a few phrases of their own, such as "Cancel" in a `MessageBox`, "(None)" in an `e.Select`,
"Please enter a number" under an `e.NumberBox`, and names that only screen readers announce. The heads include
translations of these into German, Spanish, French, Japanese, Korean, Portuguese, Russian and Chinese, and widget
libraries can include translations of theirs.

## Choose the language

By default, the widgets use the language of the browser (or outside a browser, of the OS or device). If your app does
not support that language, the widgets' phrases and your own text end up in different languages. To prevent that,
tell `initUi` which language to use:

- **If your app has only one language**, name it:

  ```ts
  initUi({ heads: htmlHead, language: 'en' });
  ```

- **If your app has several**, pick the best one for the user:

  ```ts
  import { chooseLanguage } from '@loyc/hydral';

  const language = chooseLanguage(navigator.languages, ['en', 'de', 'fr']) ?? 'en';
  initUi({ heads: htmlHead, language });
  ```

If your app shows only English, you can also
[leave the translations out of your bundle](../minimizing-bundle-size.mdx#leaving-out-translations).

## Translate your app's phrases

If you already use a translation library such as i18next, keep using it for your own text, and skip to
[Use another translation system](#use-another-translation-system). Otherwise, use Hydral's `t`:

1. Pass each phrase, in English, to `t` while a component renders. Don't call `t` at the top level of a module, where
   it would run before `initUi` installs your translations.
2. Write the translations in a `TranslationMap`, by phrase and then by language code.
3. Give the map to `initUi`, wrapped in `makeTranslator`.

```tsx
import { makeTranslator, t, type TranslationMap } from '@loyc/hydral';
import { initUi, m, reactive } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

const appTranslations: TranslationMap = {
  'Delete {name}': { de: '{name} löschen', fr: 'Supprimer {name}' },
};

initUi({ heads: htmlHead, language: 'de', translators: [makeTranslator(appTranslations)] });

const DeleteButton = reactive(function DeleteButton({ name }: { name: string }) {
  return <m.Button>{t('Delete {name}', { name })}</m.Button>; // "Pumpe 1 löschen"
});
```

Put values in `{name}` placeholders, as above, instead of joining strings, since word order differs between languages.
A translation for `de` also serves regions such as `de-AT`. If a phrase has no translation, `t` returns the English.

To split a large map into several files, combine them with `mergeTranslationMaps([map1, map2])`.

### Plurals

Where the text depends on a number, write a function of the values instead of a string. Add an `en` entry too if the
English text varies:

```ts
const appTranslations: TranslationMap = {
  'Delete {n} file(s)?': {
    en: ({ n }) => n === 1 ? 'Delete the file?' : 'Delete {n} files?',
    de: ({ n }) => n === 1 ? 'Die Datei löschen?' : '{n} Dateien löschen?',
  },
};

t('Delete {n} file(s)?', { n: 3 }); // "Delete 3 files?"
```

For a language with more than two forms, such as Russian, call `choosePlural`:

```ts
ru: ({ n }) => choosePlural('ru', Number(n), {
  one: 'Удалить {n} файл?', few: 'Удалить {n} файла?', many: 'Удалить {n} файлов?', other: 'Удалить {n} файла?',
}),
```

### Phrases with two meanings

If the same English text needs two translations, give one of them a key as the third argument of `t`, and use the key in
the map:

```ts
const appTranslations: TranslationMap = {
  'Open': { de: 'Offen' },              // the valve is open
  'command.open': { de: 'Öffnen' },     // open a file
};

t('Open');                            // "Offen"
t('Open', undefined, 'command.open'); // "Öffnen"
```

## Change or add translations of the widgets' phrases

Put your translations in the same map as your app's. `t` asks your translators before it uses the translations that
heads and libraries include, so yours win:

```ts
const appTranslations: TranslationMap = {
  'Cancel': { de: 'Abbruch' }, // instead of "Abbrechen"
};
```

To support a language that Hydral lacks, translate the phrases that are the keys of `widgetTranslations`,
`dateTranslations` (if you use the date and time editors) and `colorTranslations` (if you use the color editors). All
three are exported by `@loyc/hydral`.

## Use another translation system

Write a `Translator`: a function that gets the English phrase, its values and its key, and returns the translation.
List it in `translators`. This one asks i18next:

```ts
import type { Translator } from '@loyc/hydral';
import i18next from 'i18next';

const askI18next: Translator = (untranslated, values, key) =>
  i18next.t(key ?? untranslated, { ...values, defaultValue: untranslated });

initUi({ heads: htmlHead, language: i18next.language, translators: [askI18next] });
```

Return `undefined`, the English phrase or the key for a phrase that you cannot translate. Then `t` tries the next
translator, and finally the translations that heads and libraries include. If your system returns something else for
unknown phrases, such as `"[missing]"`, convert that to `undefined`; otherwise it appears on the screen.

With your own translation system, you can still use Hydral's helpers: `fillPlaceholders(text, values)` replaces
`{name}` placeholders, and `choosePlural` and `chooseLanguage` work as shown above.

## Let the user switch languages

`setLanguage` and `initUi({ language })` do not re-render anything. The simplest solution is to save the user's
choice and reload the page.

To switch without reloading, make the widgets depend on the language:

1. Install a reactivity adapter: `simpleReactivityAdapter` or `mobxReactivityAdapter`.
2. Keep the language in a box of that adapter (or a MobX observable), and read the box in a translator. Then every
   `reactive()` component that calls `t` re-renders when the box changes.
3. Wrap your own components that call `t` in `reactive()`. Hydral's widgets already are.
4. To switch, call `setLanguage` first, and then set the box.

```ts
import { makeTranslator, setLanguage } from '@loyc/hydral';
import { initUi, simpleReactivityAdapter } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

// Don't write box('en') here: it is not reactive until initUi has installed the adapter
const language = simpleReactivityAdapter.box('en');
const watchLanguage = () => {
  language.get();
  return undefined; // lets the next translator answer
};
initUi({
  heads: htmlHead, reactivity: simpleReactivityAdapter, language: 'en',
  translators: [watchLanguage, makeTranslator(appTranslations)], // watchLanguage must come first
});

function switchLanguage(next: string) {
  setLanguage(next); // first, since the widgets use it when they re-render
  language.set(next);
}
```

See the [design notes](https://github.com/loycnet/hydral/blob/master/docs/design/translation.md) for edge cases.
