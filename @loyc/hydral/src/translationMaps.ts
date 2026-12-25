// Layer 3 of translation: Hydral's own system, TranslationMaps, which `makeTranslator` turns into
// a Translator for `setTranslators` or `initUi`.
import { getLanguage, setDefaultTranslator, type PhraseValues, type Translator } from './translation.js';
import { fillPlaceholders, splitLanguageCode } from './translationHelpers.js';

/** A translation: text with `{name}` placeholders, or a function of the values (for plurals and
 *  the like). */
export type Translation = string | ((values: PhraseValues) => string);

/** Translations of each phrase (or key), by language: { Cancel: { de: 'Abbrechen' } }. */
export type TranslationMap = Record<string, Partial<Record<string, Translation>>>;

let defaultTranslations: TranslationMap = {};

/** Adds translations of a library's (or head's) own phrases, so that its widgets appear in the
 *  user's language (`getLanguage()`) even if the app does not mention them. `t` asks the app's
 *  translators first, so that the app can change any translation. If several maps translate the
 *  same phrase into the same language, the last one added wins, so give a phrase that could mean
 *  something else in another library a key.
 *  @example
 *      addDefaultTranslations({ 'Empty the tank': { de: 'Tank leeren', fr: 'Vider le réservoir' } }); */
export function addDefaultTranslations(map: TranslationMap): void {
    defaultTranslations = mergeTranslationMaps([defaultTranslations, map]);
    setDefaultTranslator(makeTranslator(defaultTranslations));
}

/** Makes a translator that looks a phrase up (by key, then by the untranslated text) in `map` for
 *  `language` (then its base language: 'de-AT', then 'de'), and fills placeholders; undefined if
 *  the map lacks it. A function translation's result gets its placeholders filled too. Without a
 *  `language`, the translator uses the current language (`getLanguage()`) on each call. */
export function makeTranslator(map: TranslationMap, language?: string): Translator {
    const fixedLanguages = language === undefined ? undefined : splitLanguageCode(language);
    return (untranslated, values, key) => {
        const languages = fixedLanguages ?? splitLanguageCode(getLanguage());
        for (const phrase of key === undefined ? [untranslated] : [key, untranslated]) {
            const translations = getOwnValue(map, phrase);
            if (translations) {
                for (const lang of languages) {
                    const translation = getOwnValue(translations, lang);
                    if (translation !== undefined) {
                        const text = typeof translation === 'string' ? translation : translation(values ?? {});
                        return fillPlaceholders(text, values);
                    }
                }
            }
        }
        return undefined;
    };
}

/** Merges maps phrase by phrase and language by language; later maps win. */
export function mergeTranslationMaps(maps: readonly TranslationMap[]): TranslationMap {
    // A phrase such as "__proto__" must be an ordinary entry.
    const merged: TranslationMap = Object.create(null);
    for (const map of maps) {
        for (const [phrase, translations] of Object.entries(map))
            merged[phrase] = { ...merged[phrase], ...translations };
    }
    return merged;
}

function getOwnValue<T>(record: Record<string, T>, key: string): T | undefined {
    return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}
