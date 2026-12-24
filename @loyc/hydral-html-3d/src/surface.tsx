import {
    useContext, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject,
} from 'react';

import type { SurfaceMaterialOptions } from './materials.js';
import { PaneTransformContext, useStableOptions, useStage3d } from './stage.js';
import type { SurfaceHandle } from './stageEngine.js';

/** Registers an HTML element as a pixel-locked Layer 1 WebGL bump-mapped backdrop inside the
 *  enclosing `<Stage3d>` (and inherits any ancestor `SplitPane` lean transforms automatically). */
export function useSurface3d(
    elementRef: RefObject<HTMLElement | null>,
    options: SurfaceMaterialOptions | false | undefined,
    paneChainOverride?: readonly number[],
): RefObject<SurfaceHandle | undefined> {
    options = useStableOptions(options);
    const stage = useStage3d();
    const engine = stage?.engine;
    const inheritedChain = useContext(PaneTransformContext);
    const paneChain = paneChainOverride ?? inheritedChain;
    const handleRef = useRef<SurfaceHandle | undefined>(undefined);
    const enabled = Boolean(engine && options);

    useLayoutEffect(() => {
        const el = elementRef.current;
        if (engine && el && options) {
            const handle = engine.registerSurface(el, options, paneChain);
            handleRef.current = handle;
            return () => {
                handle.dispose();
                handleRef.current = undefined;
            };
        }
    // Depend on `engine` (not the context wrapper) so changing containerDefaults never resets surfaces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [engine, enabled, elementRef]);

    useEffect(() => {
        if (options && handleRef.current) {
            handleRef.current.updateOptions(options);
        }
    }, [options]);

    useEffect(() => {
        if (handleRef.current) {
            handleRef.current.setPaneChain(paneChain);
        }
    }, [paneChain]);

    return handleRef;
}

/** Props of `<Surface3d>`, a convenience wrapper that gives any region a lit 3D backdrop. */
export interface Surface3dProps {
    children?: ReactNode;
    surface?: SurfaceMaterialOptions | false;
    className?: string;
    style?: CSSProperties;
}

/** A container whose background is rendered as a lit bump-mapped PBR panel in Layer 1 (or a flat
 *  themed color when `<Stage3d>` is in WebGL fallback mode). */
export function Surface3d(p: Surface3dProps) {
    const stage = useStage3d();
    const ref = useRef<HTMLDivElement>(null);
    const surface = p.surface ?? {};
    useSurface3d(ref, surface);
    const has3d = Boolean(stage && surface);
    const fallbackBg = !stage && surface
        ? (surface.color ?? 'var(--h-background)')
        : undefined;
    return (
        <div ref={ref}
             className={has3d ? (p.className ? `h-3d-surface ${p.className}` : 'h-3d-surface') : p.className}
             style={{ backgroundColor: has3d ? 'transparent' : fallbackBg, ...p.style }}>
            {p.children}
        </div>
    );
}
