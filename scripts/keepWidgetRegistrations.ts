import type { Plugin } from 'vite';

/** Keeps imports such as `import './colorWheel.js'`, which register a widget or translations, when a
 *  bundle is made from the packages' sources: core's package.json lists only its built modules in
 *  `sideEffects`, so the bundler would drop them. (Vite's dev server drops nothing.) */
export function keepWidgetRegistrations(): Plugin {
    return {
        name: 'keep-widget-registrations',
        transform: code => registersOnImport(code) ? { code, moduleSideEffects: true } : undefined,
    };
}

/** Whether a module calls a function that registers widgets or translations at its top level. */
export function registersOnImport(code: string): boolean {
    return /^(setRegistryDefaults|addDefaultTranslations)\(/m.test(code);
}
