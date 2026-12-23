import {
    getPaneLayout, getSeparatorPosition, m, reactive, useSplitPane,
    type FullSplitPaneProps, type PaneIndex, type SplitPaneState,
} from '@loyc/hydral/react';
import { installCss, joinClasses, splitPaneCss, useMeasurement, useWidgetStyle } from '@loyc/hydral-html';
import {
    useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject,
} from 'react';

import { installHtml3dDefaultsOnce } from './defaults.js';
import type { SplitPaneSurfaces3d } from './extras.js';
import type { SurfaceMaterialOptions } from './materials.js';
import { PaneTransformContext, useStage3d, type Stage3dContextValue } from './stage.js';
import type { PaneHandle } from './stageEngine.js';
import { useSurface3d } from './surface.js';

/** 3D-aware SplitPane for `@loyc/hydral-html-3d`. Outside `<Stage3d>` it behaves identically to
 *  `@loyc/hydral-html`'s `SplitPane`. Inside `<Stage3d>`, when both panes have sizes and overlap,
 *  the covered pane smoothly leans back around its outer edge by the exact half-covered tilt angle
 *  and applies a live `clip-path: inset(...)` so its HTML never bleeds through the focused pane's
 *  WebGL-backed background. Nested `SplitPane`s and `Surface3d`s compose their 3D transforms. */
export const SplitPane = reactive(function SplitPane(p: FullSplitPaneProps) {
    installHtml3dDefaultsOnce();
    const stage = useStage3d();
    const rootRef = useRef<HTMLDivElement>(null);
    const paneRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)] as const;
    const isHorizontal = Boolean(p.left || p.right);
    const hasBothSides = Boolean((p.left && p.right) || (p.top && p.bottom));
    const [available] = useMeasurement(
        measureAvailable, 0, () => [rootRef.current, paneRefs[0].current, paneRefs[1].current]);
    const split = useSplitPane(p, available);
    const { horizontal, overlap } = split;
    const sideNames = horizontal ? ['left', 'right'] : ['top', 'bottom'];
    installCss(splitPaneCss);
    const root = useWidgetStyle('SplitPane', p, [
        horizontal ? 'horizontal' : 'vertical',
        ...overlap?.overlapping ? ['overlapping'] : [],
    ]);
    const separator = p.inSeparator;
    const paneSurfaces = resolvePaneSurfaces(p.surface3d, stage);

    const content = <>
        <SplitPaneSlot index={0} split={split} available={available} sideName={sideNames[0]}
                       paneRef={paneRefs[0]} splitRef={rootRef} stage={stage}
                       surface={paneSurfaces[0]} maxLeanAngle={p.maxLeanAngle3d}>
            {p.children[0]}
        </SplitPaneSlot>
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
        <SplitPaneSlot index={1} split={split} available={available} sideName={sideNames[1]}
                       paneRef={paneRefs[1]} splitRef={rootRef} stage={stage}
                       surface={paneSurfaces[1]} maxLeanAngle={p.maxLeanAngle3d}>
            {p.children[1]}
        </SplitPaneSlot>
    </>;
    return p.noContainer && !overlap ? content : <div ref={rootRef} {...root} id={p.id}>{content}</div>;

    function measureAvailable(): number {
        const sizeOf = (el: HTMLElement | null) => (!el ? 0 : isHorizontal ? el.offsetWidth : el.offsetHeight);
        const container = rootRef.current;
        return !hasBothSides
            ? sizeOf(paneRefs[0].current) + sizeOf(paneRefs[1].current)
            : !container ? 0 : isHorizontal ? container.clientWidth : container.clientHeight;
    }
});

interface SplitPaneSlotProps {
    index: PaneIndex;
    split: SplitPaneState;
    available: number;
    sideName: string;
    paneRef: RefObject<HTMLDivElement | null>;
    splitRef: RefObject<HTMLDivElement | null>;
    stage: Stage3dContextValue | undefined;
    surface: SurfaceMaterialOptions | false | undefined;
    maxLeanAngle: number | undefined;
    children: ReactNode;
}

function SplitPaneSlot(props: SplitPaneSlotProps) {
    const {
        index, split, available, sideName, paneRef, splitRef, stage, surface, maxLeanAngle, children,
    } = props;
    const engine = stage?.engine;
    const { horizontal, overlap } = split;
    const isCovered = Boolean(overlap?.overlapping && split.focused !== index);
    const paneRoot = useWidgetStyle(['pane', sideName, 'split-pane'], split.sides[index] ?? {},
                                    isCovered ? ['covered'] : []);
    const handleRef = useRef<PaneHandle | undefined>(undefined);
    const [paneId, setPaneId] = useState<number | undefined>(undefined);
    const parentChain = useContext(PaneTransformContext);
    const paneChain = useMemo(
        () => (paneId === undefined ? parentChain : [...parentChain, paneId]),
        [parentChain, paneId]);

    const focusedSize = overlap ? overlap.sizes[split.focused] : 0;
    const coveredSize = overlap ? overlap.sizes[1 - split.focused] : 0;
    const hasOverlapConfig = Boolean(overlap);

    useLayoutEffect(() => {
        const paneEl = paneRef.current;
        const splitEl = splitRef.current ?? paneEl?.parentElement ?? null;
        if (engine && hasOverlapConfig && paneEl && splitEl) {
            const handle = engine.registerPane({
                paneElement: paneEl,
                splitElement: splitEl,
                horizontal,
                paneIndex: index,
                overlapping: Boolean(overlap?.overlapping),
                isCovered,
                containerSize: available,
                focusedSize,
                coveredSize,
                maxLeanAngle,
            });
            handleRef.current = handle;
            setPaneId(handle.id);
            return () => {
                handle.dispose();
                handleRef.current = undefined;
                setPaneId(undefined);
            };
        }
    // Re-register only when engine, overlap mode, or pane identity changes; live updates flow below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [engine, hasOverlapConfig, paneRef, splitRef, index]);

    useLayoutEffect(() => {
        const paneEl = paneRef.current;
        const splitEl = splitRef.current ?? paneEl?.parentElement ?? null;
        if (handleRef.current && paneEl && splitEl) {
            handleRef.current.update({
                paneElement: paneEl,
                splitElement: splitEl,
                horizontal,
                paneIndex: index,
                overlapping: Boolean(overlap?.overlapping),
                isCovered,
                containerSize: available,
                focusedSize,
                coveredSize,
                maxLeanAngle,
            });
        }
    }, [
        paneRef, splitRef, horizontal, index, overlap?.overlapping, isCovered,
        available, focusedSize, coveredSize, maxLeanAngle,
    ]);

    useSurface3d(paneRef, surface, paneChain);
    const hasSurface = Boolean(engine && surface);

    return (
        <div ref={paneRef} {...paneRoot}
             className={joinClasses(paneRoot.className, hasSurface && 'h-3d-surface')}
             id={split.sides[index]?.id}
             style={{
                 ...getPaneLayout(split, index),
                 ...hasSurface ? { backgroundColor: 'transparent' } : undefined,
                 ...paneRoot.style,
             }}
             onPointerDown={() => split.focus(index)} onFocus={() => split.focus(index)}>
            <PaneTransformContext.Provider value={paneChain}>
                {children}
            </PaneTransformContext.Provider>
        </div>
    );
}

function resolvePaneSurfaces(
    prop: SplitPaneSurfaces3d | undefined,
    stage: Stage3dContextValue | undefined,
): [SurfaceMaterialOptions | false | undefined, SurfaceMaterialOptions | false | undefined] {
    if (!stage || prop === false) {
        return [false, false];
    }
    if (Array.isArray(prop)) {
        const fallback = stage.containerDefaults.splitPane;
        return [prop[0] === undefined ? fallback : prop[0], prop[1] === undefined ? fallback : prop[1]];
    }
    const single = (prop ?? stage.containerDefaults.splitPane) as SurfaceMaterialOptions | false | undefined;
    return [single, single];
}
