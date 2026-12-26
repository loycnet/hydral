export * from './colors.js';
export * from './dates.js';
export * from './geometry.js';
export * from './holders.js';
export * from './numbers.js';
export * from './reactivity.js';
export * from './units.js';
export * from './validation.js';

// Translation (see docs/design/translation.md). 1: `t` and translators, for any translation system
export {
    getLanguage, setLanguage, setTranslators, t, type PhraseValues, type Translator,
} from './translation.js';
// 2: helpers for any translation system
export { chooseLanguage, choosePlural, fillPlaceholders, splitLanguageCode } from './translationHelpers.js';
// 3: Hydral's own translation system, and translations of the widgets' phrases
export * from './translationMaps.js';
export * from './widgetTranslations.js';
export * from './dateTranslations.js';
export * from './colorTranslations.js';
