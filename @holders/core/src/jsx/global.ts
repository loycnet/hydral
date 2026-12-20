import * as react from 'react';
import * as reactJsxDevRuntime from 'react/jsx-dev-runtime';
import * as reactJsxRuntime from 'react/jsx-runtime';

import { convertCreateElementTags, convertJsxTagsToWidgets } from './index.js';

// What `initUi({ globallyReplaceElementCreation })` does: it replaces React's own element creation
// functions, so that the lowercase tags of `@holders/core/jsx` become widgets in every element
// that the app creates, including those of libraries. See `UiSettings` for its pitfalls.

/** React's functions that make elements. */
interface ElementCreation {
    createElement: typeof react.createElement;
    jsx: typeof reactJsxRuntime.jsx;
    jsxs: typeof reactJsxRuntime.jsxs;
    /** Undefined in production builds of React. */
    jsxDEV: typeof reactJsxDevRuntime.jsxDEV | undefined;
}

/** React's functions as they were before `replaceElementCreation(true)`. */
let originals: ElementCreation | undefined;

/** Replaces React's `createElement`, `jsx`, `jsxs` and `jsxDEV` with functions that convert the
 *  lowercase tags of `@holders/core/jsx` to widgets, or (if `replace` is false) puts the originals
 *  back. Does nothing if they are already replaced, or already the originals. */
export function replaceElementCreation(replace: boolean): void {
    const exports = getModuleObjects();
    if (replace && !originals) {
        const was: ElementCreation = {
            createElement: exports.react.createElement, jsx: exports.jsxRuntime.jsx,
            jsxs: exports.jsxRuntime.jsxs, jsxDEV: exports.jsxDevRuntime.jsxDEV,
        };
        // The app cannot fix a library's props, so leave unsupported props unchecked.
        const runtime = convertJsxTagsToWidgets({ ...was, Fragment: react.Fragment }, { checkProps: false });
        try {
            Object.assign(exports.react, { createElement: convertCreateElementTags(was.createElement) });
            Object.assign(exports.jsxRuntime, { jsx: runtime.jsx, jsxs: runtime.jsxs });
            if (was.jsxDEV)
                Object.assign(exports.jsxDevRuntime, { jsxDEV: runtime.jsxDEV });
        } catch (error) {
            restore(was);
            throw new Error('globallyReplaceElementCreation cannot change React\'s exports, which are read-only '
                            + `in this environment (${String(error)})`);
        }
        originals = was;
    } else if (!replace && originals) {
        restore(originals);
        originals = undefined;
    }

    function restore(functions: ElementCreation) {
        const { createElement, jsx, jsxs, jsxDEV } = functions;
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

/** Reports whether `initUi` must reject a head that renders HTML. */
export function isElementCreationReplaced(): boolean {
    return originals !== undefined;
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
