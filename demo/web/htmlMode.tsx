import { reactive } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

import type { Mode } from './modes.js';
import { web } from './webModel.js';

export const htmlMode: Mode = {
    head: htmlHead,
    Frame: reactive(function HtmlFrame({ children }) {
        return <div className={web.isDark ? 'page dark' : 'page'}>{children}</div>;
    }),
};
