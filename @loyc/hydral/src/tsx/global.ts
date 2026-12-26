import * as react from 'react';
import * as reactJsxDevRuntime from 'react/jsx-dev-runtime';
import * as reactJsxRuntime from 'react/jsx-runtime';

import { convertCreateElementTags, convertJsxTagsToWidgets } from './index.js';

// What `initUi({ globallyReplaceElementCreation: replaceElementCreation })` does: it replaces
// React's own element creation functions, so that the lowercase tags of `@loyc/hydral/jsx` become
// widgets in every element that the app creates, including those of libraries. See `UiSettings`
// for its pitfalls. Apps pass the function to `initUi`, rather than `true`, so that only those that
// use it bundle this folder.

/** Replaces React's `createElement`, `jsx`, `jsxs` and `jsxDEV` with functions that convert the
 *  lowercase tags of `@loyc/hydral/jsx` to widgets. Give it to `initUi` as the setting
 *  `globallyReplaceElementCreation`, whose comment lists its pitfalls, instead of calling it.
 *  Returns a function that puts the originals back. */
export function replaceElementCreation(): () => void {
    const exports = getModuleObjects();
    const { createElement } = exports.react, { jsx, jsxs } = exports.jsxRuntime;
    // Undefined in production builds of React
    const jsxDEV = exports.jsxDevRuntime.jsxDEV as typeof reactJsxDevRuntime.jsxDEV | undefined;
    // The app cannot fix a library's props, so leave unsupported props unchecked.
    const runtime = convertJsxTagsToWidgets({ jsx, jsxs, jsxDEV, Fragment: react.Fragment }, { checkProps: false });
    try {
        Object.assign(exports.react, { createElement: convertCreateElementTags(createElement) });
        Object.assign(exports.jsxRuntime, { jsx: runtime.jsx, jsxs: runtime.jsxs });
        if (jsxDEV)
            Object.assign(exports.jsxDevRuntime, { jsxDEV: runtime.jsxDEV });
    } catch (error) {
        restore();
        throw new Error('globallyReplaceElementCreation cannot change React\'s exports, which are read-only '
                        + `in this environment (${String(error)})`);
    }
    return restore;

    function restore() {
        restoreIfChanged(exports.react, 'createElement', createElement);
        restoreIfChanged(exports.jsxRuntime, 'jsx', jsx);
        restoreIfChanged(exports.jsxRuntime, 'jsxs', jsxs);
        if (jsxDEV)
            restoreIfChanged(exports.jsxDevRuntime, 'jsxDEV', jsxDEV);
    }

    // A failed assignment leaves a read-only export unchanged; do not try writing it again.
    function restoreIfChanged<T, K extends keyof T>(module: T, name: K, original: T[K]) {
        if (module[name] !== original)
            module[name] = original;
    }
}

/** Gets React's CommonJS `module.exports` objects. Interop namespace wrappers retain these as
 *  `default`; patching the wrappers alone would miss consumers that use `require` directly.
 *  Consumers that copied functions, including Node ESM named imports and Babel wildcard
 *  imports, keep their copies (see `UiSettings.globallyReplaceElementCreation`). */
function getModuleObjects() {
    return { react: getModuleObject(react), jsxRuntime: getModuleObject(reactJsxRuntime),
             jsxDevRuntime: getModuleObject(reactJsxDevRuntime) };

    function getModuleObject<T extends object>(namespace: T): T {
        return (namespace as T & { default?: T }).default ?? namespace;
    }
}
