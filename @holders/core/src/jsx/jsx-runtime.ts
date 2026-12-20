// The JSX runtime that production builds of files compiled with `"jsxImportSource":
// "@holders/core/jsx"` call: React's, converting HTML-like tags to widgets (see index.ts).
import * as reactJsxRuntime from 'react/jsx-runtime';

import { convertJsxTagsToWidgets } from './index.js';

export type { JSX } from './index.js';
export const { jsx, jsxs, Fragment } = convertJsxTagsToWidgets(reactJsxRuntime);
