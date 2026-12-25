import { addDefaultTranslations, widgetTranslations } from '@loyc/hydral';
import type { Head } from '@loyc/hydral/react';

import { htmlLazyHeadWithoutTranslations } from './lazyHeadWithoutTranslations.js';

/** `htmlHead` in two parts: the page first loads the common widgets, those that a form is made of,
 *  and translations, and meanwhile the other widgets, which show nothing until they have loaded.
 *  Bundlers that cannot split code, such as Metro, put both in one bundle. */
export const htmlLazyHead = {
    ...htmlLazyHeadWithoutTranslations,
    setUp() {
        htmlLazyHeadWithoutTranslations.setUp();
        addDefaultTranslations(widgetTranslations);
    },
} satisfies Head;
