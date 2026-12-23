import { reactive, type FullScrollerProps } from '@loyc/hydral/react';
import { assignRef, joinClasses, Scroller as HtmlScroller } from '@loyc/hydral-html';
import { useLayoutEffect, useRef } from 'react';

import { installHtml3dDefaultsOnce } from './defaults.js';
import { useStage3d } from './stage.js';
import { useSurface3d } from './surface.js';

/** 3D-aware Scroller for `@loyc/hydral-html-3d`. Wraps `@loyc/hydral-html`'s `Scroller` (preserving stumpy
 *  scroll bars, adornments, wheel forwarding, and scroll holders) and attaches a Layer 1 lit
 *  bump-mapped backdrop + optional edge-mounted lights that stay synced to `scrollX`/`scrollY`. */
export const Scroller = reactive(function Scroller(p: FullScrollerProps) {
    installHtml3dDefaultsOnce();
    const stage = useStage3d();
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const surface = !stage ? false
        : p.surface3d !== undefined ? p.surface3d : stage.containerDefaults.scroller;
    const handleRef = useSurface3d(viewportRef, surface);
    const hasSurface = Boolean(stage && surface);

    const scrollX = p.scrollX?.get();
    const scrollY = p.scrollY?.get();
    useLayoutEffect(() => {
        const el = viewportRef.current;
        if (el && handleRef.current) {
            handleRef.current.setScroll(el.scrollLeft, el.scrollTop);
        }
    }, [scrollX, scrollY, hasSurface, handleRef]);

    const userViewport = p.htmlViewport;
    return (
        <HtmlScroller {...p}
                      className={joinClasses(p.className, hasSurface && 'h-3d-surface')}
                      style={hasSurface ? { backgroundColor: 'transparent', ...p.style } : p.style}
                      htmlViewport={{
                          ...userViewport,
                          ref: el => {
                              viewportRef.current = el;
                              assignRef(userViewport?.ref, el);
                          },
                          onScroll: e => {
                              userViewport?.onScroll?.(e);
                              const el = e.currentTarget;
                              handleRef.current?.setScroll(el.scrollLeft, el.scrollTop);
                          },
                      }}/>
    );
});
