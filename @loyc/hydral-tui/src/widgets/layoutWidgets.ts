import type { Head } from '@loyc/hydral/react';

import { Draggable } from './panels/Draggable.js';
import { Grid, GridRow } from './panels/Grid.js';
import { Expander, GroupBox, Separator } from './panels/GroupBox.js';
import { HScrollBar, Scroller, VScrollBar } from './panels/Scroller.js';
import { SplitPane } from './panels/SplitPane.js';
import { Svg, tuiSvg } from './panels/Svg.js';

/** Grids, scrolling, splitting, dragging, group boxes, expanders, separators and drawings (milestone M3). */
export const layoutWidgets = {
    e: {},
    c: { Grid, GridRow, Scroller, SplitPane, GroupBox, Expander },
    m: { Draggable, HScrollBar, VScrollBar, Separator, Svg },
    s: tuiSvg,
} satisfies Head;
