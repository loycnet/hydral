import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import type { Head } from '@loyc/hydral/react';

import { htmlHeadWithoutTranslations } from './headWithoutTranslations.js';

/** The widgets of the HTML head, for `initUi({ heads: htmlHead })` from `@loyc/hydral/react`, with
 *  translations of their phrases. */
export const htmlHead = {
    ...htmlHeadWithoutTranslations,
    setUp() {
        htmlHeadWithoutTranslations.setUp();
        addDefaultTranslations(widgetTranslations);
    },
} satisfies Head;
