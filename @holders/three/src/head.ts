import type { Head } from '@holders/core/react';
import { htmlHead } from '@holders/html';

import { Div, FlexCol, FlexRow, GroupBox } from './containers.js';
import { ListBox } from './ListBox.js';
import { Scroller } from './Scroller.js';
import { SplitPane } from './SplitPane.js';

/** The 3D-backdrop + HTML-foreground head of `@holders`: includes every widget of `htmlHead`
 *  plus 3D-aware `SplitPane`, `Scroller`, `GroupBox`, `FlexRow`, `FlexCol`, `Div`, and `ListBox`
 *  that sync with an enclosing `<ThreeStage>`. Pass to `initUi({ heads: threeHead })`. */
export const threeHead = {
    ...htmlHead,
    e: {
        ...htmlHead.e,
        ListBox,
    },
    c: {
        ...htmlHead.c,
        FlexRow,
        FlexCol,
        Div,
        SplitPane,
        Scroller,
        GroupBox,
    },
} satisfies Head;
