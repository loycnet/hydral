import type { Head } from '@loyc/hydral/react';

import * as css from './css.js';
import { htmlControlsHead, htmlStructureHead } from './headParts.js';
import { installCss } from './styling.js';

// htmlHead has a module of its own because bundlers keep a spread of an object even when nothing
// uses the result, so heads that import htmlStructureHead would otherwise bundle every HTML control.

/** The widgets of the HTML head, for `initUi({ heads: htmlHead })` from `@loyc/hydral/react`. */
export const htmlHead = {
    ...htmlStructureHead,
    e: { ...htmlStructureHead.e, ...htmlControlsHead.e },
    c: { ...htmlStructureHead.c, ...htmlControlsHead.c },
    m: { ...htmlStructureHead.m, ...htmlControlsHead.m },
    setUp() {
        htmlStructureHead.setUp();
        // All at once, since the head bundles all of it anyway, and a style can extend any widget's
        installCss(...Object.values(css));
    },
} satisfies Head;
