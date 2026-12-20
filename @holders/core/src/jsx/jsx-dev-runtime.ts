// The JSX runtime that development builds of files compiled with `"jsxImportSource":
// "@holders/core/jsx"` call: React's, converting HTML-like tags to widgets (see index.ts).
import * as reactJsxDevRuntime from 'react/jsx-dev-runtime';

import { convertJsxTagsToWidgets } from './index.js';

export type { JSX } from './index.js';
export const { jsxDEV, Fragment } = convertJsxTagsToWidgets(reactJsxDevRuntime);
