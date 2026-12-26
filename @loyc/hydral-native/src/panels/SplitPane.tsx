import { m, reactive, type SplitPaneProps } from '@loyc/hydral/react';
import {
    getClassNames, getPaneLayout, getSeparatorPosition, getSplitPaneSides, type PaneIndex, useSplitPane,
} from '@loyc/hydral/impl';
import { View } from 'react-native';

import { getLength, useLayoutSizes } from '../basics/measuring.js';
import { PartView, useWidgetStyle } from '../css/styling.js';
import { useWidgetEvents } from '../hooks/events.js';

/** Two panes and a separator between them. The panes are parts named `pane`, with the class of
 *  their side (`left`, `right`, `top` or `bottom`) and the classes and style of their side's
 *  settings; they are parts of the SplitPane even with `noContainer`, which leaves its View out.
 *  The separator is an `m.Draggable` with the class `separator`, thick enough for a finger but
 *  overlapping the panes so that it takes 1px of space, holding a thinner part `line`. It is an
 *  adjustable control (role `slider`) whose value is the size of the pane that it resizes. The
 *  root has the state `horizontal` or `vertical`; when both panes have settings and do not fit,
 *  it has the state `overlapping`, and the pane underneath has the state `covered` until a touch
 *  on it brings it to the top. */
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
    const events = useWidgetEvents(p);
    const content = <>
        {renderPane(0)}
        <m.Draggable {...separator} className={joinClasses('separator', separator?.className)}
                     keyStep={split.keyStep}
                     {...horizontal ? { xValue: split.activeSize, xPerPixel: split.perPixel }
                                    : { yValue: split.activeSize, yPerPixel: split.perPixel }}
                     nativeView={{
                         'aria-valuenow': split.activeSize && Math.round(split.activeSize.get()),
                         'aria-valuemin': split.active === undefined ? undefined : split.minSizes[split.active],
                         'aria-valuemax': split.activeMaxSize,
                         ...separator?.nativeView,
                         style: [getSeparatorPosition(split), separator?.nativeView?.style],
                     }}>
            <PartView part="line"/>
        </m.Draggable>
        {renderPane(1)}
    </>;
    return p.noContainer && !overlap ? content
        : <View {...events} nativeID={p.id} style={root.view} onLayout={onLayoutOf(0)}>
            {root.provideToView(content)}
        </View>;

    // A touch on a pane brings it to the top, without taking the touch from the widgets in it
    function renderPane(i: PaneIndex) {
        const side = split.sides[i];
        const classNames = joinClasses(sideNames[i], side && getClassNames(side));
        const pane = root.part('pane', overlap?.overlapping && split.focused !== i ? ['covered'] : [],
                               { className: classNames, style: side?.style });
        return (
            <View nativeID={side?.id} style={[pane.view, getPaneLayout(split, i)]} onLayout={onLayoutOf(i + 1)}
                  onStartShouldSetResponderCapture={() => {
                      split.focus(i);
                      return false;
                  }}>
                {pane.provideToView(p.children[i])}
            </View>
        );
    }
});

function joinClasses(...names: Array<string | undefined>): string {
    return names.filter(Boolean).join(' ');
}
