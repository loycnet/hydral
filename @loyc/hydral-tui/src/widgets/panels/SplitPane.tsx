import { m, reactive, type SplitPaneProps } from '@loyc/hydral/react';
import {
    getClassNames, getPaneLayout, getSeparatorPosition, getSplitPaneSides, type PaneIndex, pickAccessibilityProps,
    useSplitPane,
} from '@loyc/hydral/impl';

import { Box } from '../../host/components.js';
import { getLength, useLayoutSizes } from '../basics/measuring.js';
import { pickEvents, useWidgetStyle } from '../css/styling.js';

/** Two panes and a separator between them. The panes are parts named `pane`, with the class of
 *  their side (`left`, `right`, `top` or `bottom`) and the classes and style of their side's
 *  settings; they are parts of the SplitPane even with `noContainer`. The separator is an
 *  `m.Draggable` with the class `separator`: a line one cell thick (`│` or `─`) that the mouse
 *  drags by whole cells, and arrow keys move by `keyStep` (10px by default). The root has the
 *  state `horizontal` or `vertical`; when both panes have settings and do not fit, it has the
 *  state `overlapping`, and the pane underneath has the state `covered` until it is clicked or
 *  focused. */
export const SplitPane = reactive(function SplitPane(p: SplitPaneProps) {
    const { horizontal, sides } = getSplitPaneSides(p);
    // The sizes of the container (0) and of the panes (1 and 2)
    const [sizes, onLayoutOf] = useLayoutSizes();
    const available = sides[0] && sides[1] ? getLength(sizes[0], horizontal)
        : getLength(sizes[1], horizontal) + getLength(sizes[2], horizontal);
    const split = useSplitPane(p, available);
    const { overlap } = split;
    const sideNames = horizontal ? ['left', 'right'] : ['top', 'bottom'];
    const root = useWidgetStyle('SplitPane', p, [horizontal ? 'horizontal' : 'vertical',
                                                 ...overlap?.overlapping ? ['overlapping'] : []]);
    const separator = p.inSeparator;
    const content = <>
        {renderPane(0)}
        <m.Draggable {...separator} className={joinClasses('separator', separator?.className)}
                     keyStep={split.keyStep}
                     {...horizontal ? { xValue: split.activeSize, xPerPixel: split.perPixel }
                                    : { yValue: split.activeSize, yPerPixel: split.perPixel }}
                     tuiBox={{
                         role: 'separator', 'aria-orientation': horizontal ? 'vertical' : 'horizontal',
                         'aria-valuenow': split.activeSize && Math.round(split.activeSize.get()),
                         'aria-valuemin': split.active === undefined ? undefined : split.minSizes[split.active],
                         'aria-valuemax': split.activeMaxSize,
                         ...separator?.tuiBox,
                         style: { ...separator?.tuiBox?.style, ...getSeparatorPosition(split) },
                     }}/>
        {renderPane(1)}
    </>;
    return p.noContainer && !overlap ? content
        : <Box {...pickAccessibilityProps(p)} id={p.id} style={root.style} onLayout={onLayoutOf(0)}
               {...pickEvents(p)}>
            {root.provideToBox(content)}
        </Box>;

    // Pressing or focusing a pane brings it to the top
    function renderPane(i: PaneIndex) {
        const side = split.sides[i], className = joinClasses(sideNames[i], side && getClassNames(side));
        const pane = root.part('pane', overlap?.overlapping && split.focused !== i ? ['covered'] : [],
                               { className, style: side?.style });
        return (
            <Box id={side?.id} style={{ ...pane.style, ...getPaneLayout(split, i) }} onLayout={onLayoutOf(i + 1)}
                 onPointerDownCapture={() => split.focus(i)} onFocus={() => split.focus(i)}>
                {pane.provideToBox(p.children[i])}
            </Box>
        );
    }
});

function joinClasses(...names: Array<string | undefined>): string {
    return names.filter(Boolean).join(' ');
}
