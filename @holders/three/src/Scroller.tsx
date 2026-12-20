import { reactive, type FullScrollerProps } from '@holders/core/react';
import { assignRef, joinClasses, Scroller as HtmlScroller } from '@holders/html';
import { useLayoutEffect, useRef } from 'react';

import { installThreeDefaultsOnce } from './defaults.js';
import { useThreeStage } from './stage.js';
import { useThreeSurface } from './surface.js';

/** 3D-aware Scroller for `@holders/three`. Wraps `@holders/html`'s `Scroller` (preserving stumpy
 *  scroll bars, adornments, wheel forwarding, and scroll holders) and attaches a Layer 1 lit
 *  bump-mapped backdrop + optional edge-mounted lights that stay synced to `scrollX`/`scrollY`. */
export const Scroller = reactive(function Scroller(p: FullScrollerProps) {
    installThreeDefaultsOnce();
    const stage = useThreeStage();
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const surface = !stage ? false
        : p.threeSurface !== undefined ? p.threeSurface : stage.containerDefaults.scroller;
    const handleRef = useThreeSurface(viewportRef, surface);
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
                      className={joinClasses(p.className, hasSurface && 'h-three-surface')}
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
