import {
    m, reactive, useSplitPane, type FullSplitPaneProps, type PaneIndex, type SplitPaneState,
} from '@holders/core/react';
import { useRef, type CSSProperties } from 'react';

import { useMeasurement } from './measuring.js';
import { joinClasses, useWidgetStyle } from './styling.js';

/** Two panes and a separator between them. The panes are parts named `pane`, which also have the
 *  part name of their side (`left`, `right`, `top` or `bottom`). The separator is an `m.Draggable`
 *  with the class `h-separator`, which arrow keys also move. The root has the state `horizontal`
 *  or `vertical`; when both panes have settings and do not fit, it has the state `overlapping`,
 *  and the pane underneath has the state `covered`. */
export const SplitPane = reactive(function SplitPane(p: FullSplitPaneProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    const paneRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
    const [available] = useMeasurement(measureAvailable, 0,
                                       () => [rootRef.current, paneRefs[0].current, paneRefs[1].current]);
    const split = useSplitPane(p, available);
    const { horizontal, overlap } = split;
    const sideNames = horizontal ? ['left', 'right'] : ['top', 'bottom'];
    const root = useWidgetStyle('SplitPane', p, [horizontal ? 'horizontal' : 'vertical',
                                                 ...overlap?.overlapping ? ['overlapping'] : []]);
    const paneRoots = [useWidgetStyle(['pane', sideNames[0], 'split-pane'], split.sides[0] ?? {}, getPaneStates(0)),
                       useWidgetStyle(['pane', sideNames[1], 'split-pane'], split.sides[1] ?? {}, getPaneStates(1))];
    const separator = p.inSeparator;
    const content = <>
        {renderPane(0)}
        <m.Draggable {...separator} className={joinClasses('h-separator', separator?.className)}
                     keyStep={split.keyStep}
                     {...horizontal ? { xValue: split.activeSize, xPerPixel: split.perPixel }
                                    : { yValue: split.activeSize, yPerPixel: split.perPixel }}
                     htmlDiv={{
                         role: 'separator',
                         'aria-orientation': horizontal ? 'vertical' : 'horizontal',
                         'aria-valuenow': split.activeSize && Math.round(split.activeSize.get()),
                         'aria-valuemin': split.active === undefined ? undefined : split.minSizes[split.active],
                         'aria-valuemax': split.activeMaxSize,
                         ...separator?.htmlDiv,
                         style: { ...separator?.htmlDiv?.style, ...getSeparatorPosition(split) },
                     }}/>
        {renderPane(1)}
    </>;
    return p.noContainer && !overlap ? content : <div ref={rootRef} {...root} id={p.id}>{content}</div>;

    function renderPane(i: PaneIndex) {
        return (
            <div ref={paneRefs[i]} {...paneRoots[i]} id={split.sides[i]?.id}
                 style={{ ...getPaneLayout(split, i), ...paneRoots[i].style }}
                 onPointerDown={() => split.focus(i)} onFocus={() => split.focus(i)}>
                {p.children[i]}
            </div>
        );
    }
    function getPaneStates(i: PaneIndex): string[] {
        return overlap?.overlapping && split.focused !== i ? ['covered'] : [];
    }
    // The space that the panes share: both panes together, or the container if both have settings
    function measureAvailable(): number {
        const sizeOf = (element: HTMLElement | null) =>
            !element ? 0 : horizontal ? element.offsetWidth : element.offsetHeight;
        const container = rootRef.current;
        return !overlap ? sizeOf(paneRefs[0].current) + sizeOf(paneRefs[1].current)
            : !container ? 0 : horizontal ? container.clientWidth : container.clientHeight;
    }
});

/** The inline style that places a pane: in a flex row or column if one pane has settings, or at
 *  its end of the container if both do. */
function getPaneLayout(split: SplitPaneState, i: PaneIndex): CSSProperties {
    if (split.overlap) {
        const atStart = i === 0 ? 0 : undefined, atEnd = i === 1 ? 0 : undefined, size = split.overlap.sizes[i];
        return {
            position: 'absolute', zIndex: split.focused === i ? 2 : 1,
            ...split.horizontal ? { top: 0, bottom: 0, left: atStart, right: atEnd, width: size }
                                : { left: 0, right: 0, top: atStart, bottom: atEnd, height: size },
        };
    } else {
        const size = split.sizes[i], min = split.minSizes[i];
        return { flex: size === undefined ? '1 1 0' : `0 1 ${size}px`,
                 ...split.horizontal ? { minWidth: min } : { minHeight: min } };
    }
}

/** The inline style that places the separator over the panes, if both have settings. */
function getSeparatorPosition(split: SplitPaneState): CSSProperties | undefined {
    const at = split.overlap?.separatorAt;
    return at === undefined ? undefined
        : split.horizontal ? { position: 'absolute', top: 0, bottom: 0, left: at }
        : { position: 'absolute', left: 0, right: 0, top: at };
}
