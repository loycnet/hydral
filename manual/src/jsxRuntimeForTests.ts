import type { JsxFunction, JsxProductionRuntime } from '@loyc/hydral/jsx';
import * as hydral from '@loyc/hydral/jsx/jsx-runtime';
import { isHtmlHead } from '@loyc/hydral/react';
import * as react from 'react/jsx-runtime';

// The JSX runtime of datatable-tree in tests. scripts/buildHeads.mts builds each head's bundle with
// or without `convertJsx`, but the tests of all heads share one Vite server, so this chooses at run
// time.

export const { Fragment } = react;
export const jsx: JsxFunction = (...args) => getRuntime().jsx(...args);
export const jsxs: JsxFunction = (...args) => getRuntime().jsxs(...args);

function getRuntime(): JsxProductionRuntime {
    return isHtmlHead() ? react as JsxProductionRuntime : hydral;
}
