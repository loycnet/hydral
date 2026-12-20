import type { Head } from '@holders/core/react';

import { htmlControlsHead, htmlStructureHead } from './headParts.js';

// htmlHead has a module of its own because bundlers keep a spread of an object even when nothing
// uses the result, so heads that import htmlStructureHead would otherwise bundle every HTML control.

/** The widgets of the HTML head, for `initUi({ heads: htmlHead })` from `@holders/core/react`. */
export const htmlHead = {
    ...htmlStructureHead,
    e: { ...htmlStructureHead.e, ...htmlControlsHead.e },
    c: { ...htmlStructureHead.c, ...htmlControlsHead.c },
    m: { ...htmlStructureHead.m, ...htmlControlsHead.m },
} satisfies Head;
