import { composeHeads } from '@loyc/hydral/react';
import { installTheme } from '@loyc/hydral-html';

import { blocksHead } from '../blocks/head.js';
import { PageFrame } from './htmlMode.js';
import type { Mode } from './modes.js';

export const customMode: Mode = {
    head: composeHeads(blocksHead, {
        // The blocks are taller than other heads' fields but need less width, so the tank's form
        // has two columns where they fit
        setUp: () => installTheme({
            '.tank-form': {
                display: 'grid', alignItems: 'start', '--h-label-width': '6em',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))',
                '& > FlexRow, & > ProgressBar, & > TextArea': { gridColumn: '1 / -1' },
            },
        }),
    }),
    Frame: PageFrame,
};
