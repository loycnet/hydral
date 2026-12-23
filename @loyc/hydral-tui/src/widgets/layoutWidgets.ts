import type { Head } from '@loyc/hydral/react';

import { Draggable } from './Draggable.js';
import { Grid, GridRow } from './Grid.js';
import { Expander, GroupBox, Separator } from './GroupBox.js';
import { HScrollBar, Scroller, VScrollBar } from './Scroller.js';
import { SplitPane } from './SplitPane.js';
import { Svg, tuiSvg } from './Svg.js';

/** Grids, scrolling, splitting, dragging, group boxes, expanders, separators and drawings (milestone M3). */
export const layoutWidgets = {
    e: {},
    c: { Grid, GridRow, Scroller, SplitPane, GroupBox, Expander },
    m: { Draggable, HScrollBar, VScrollBar, Separator, Svg },
    s: tuiSvg,
} satisfies Head;
