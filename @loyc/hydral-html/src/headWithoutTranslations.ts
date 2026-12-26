import type { Head } from '@loyc/hydral/react';

import * as css from './css/defaultCss.js';
import { htmlControlsHead, htmlStructureHead } from './headParts.js';
import { installCss } from './css/styling.js';

// This head has a module of its own because bundlers keep a spread of an object even when nothing
// uses the result, so heads that import htmlStructureHead would otherwise bundle every HTML control.

/** `htmlHead` without the translations of Hydral's own phrases (`widgetTranslations`), to make an app
 *  smaller that shows only English or has its own translations. */
export const htmlHeadWithoutTranslations = {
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
