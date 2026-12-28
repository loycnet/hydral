export * from './all-purpose/colors.js';
export * from './all-purpose/dates.js';
export * from './parsing/parseDateInput.js';
export * from './all-purpose/geometry.js';
export * from './holders/holders.js';
export * from './all-purpose/numbers.js';
export * from './parsing/parseNumericInput.js';
export * from './holders/reactivity.js';
export {
    containsPoint, copyBlobToClipboard, copyToClipboard, ctrlOrCmdName, delay, getClipboardText, isCtrlOrCmd,
    isEventOnElement, isMacLike, isValidColor, withTimeout, type HeadClipboard, type ISimpleFile,
} from './platform/os-services.js';
export * from './all-purpose/units.js';
export * from './all-purpose/validation.js';

// Translation (see docs/design/translation.md). 1: `t` and translators, for any translation system
export {
    getLanguage, setLanguage, setTranslators, t, type PhraseValues, type Translator,
} from './language/translation.js';
// 2: helpers for any translation system
export { chooseLanguage, choosePlural, fillPlaceholders, splitLanguageCode } from './language/translationHelpers.js';
// 3: Hydral's own translation system, and translations of the widgets' phrases
export * from './language/translationMaps.js';
export * from './language/widgetTranslations.js';
export * from './language/dateTranslations.js';
export * from './language/colorTranslations.js';
