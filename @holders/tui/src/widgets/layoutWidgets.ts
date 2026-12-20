import type { Head } from '@holders/core/react';

import { Draggable } from './Draggable.js';
import { Expander, GroupBox, Separator } from './GroupBox.js';
import { HScrollBar, Scroller, VScrollBar } from './Scroller.js';
import { SplitPane } from './SplitPane.js';
import { Svg, tuiSvg } from './Svg.js';

/** Scrolling, splitting, dragging, group boxes, expanders, separators and drawings (milestone M3). */
export const layoutWidgets = {
    e: {},
    c: { Scroller, SplitPane, GroupBox, Expander },
    m: { Draggable, HScrollBar, VScrollBar, Separator, Svg },
    s: tuiSvg,
} satisfies Head;
