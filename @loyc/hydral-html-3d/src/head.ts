import type { Head } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';

import { Div, FlexCol, FlexRow, GroupBox } from './panels/containers.js';
import { ListBox } from './value-editors/ListBox.js';
import { Scroller } from './panels/Scroller.js';
import { SplitPane } from './panels/SplitPane.js';

/** The 3D-backdrop + HTML-foreground head of `@loyc/hydral`: includes every widget of `htmlHead`
 *  plus 3D-aware `SplitPane`, `Scroller`, `GroupBox`, `FlexRow`, `FlexCol`, `Div`, and `ListBox`
 *  that sync with an enclosing `<Stage3d>`. Pass to `initUi({ heads: html3dHead })`. */
export const html3dHead = {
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
