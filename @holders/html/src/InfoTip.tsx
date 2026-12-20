import { t } from '@holders/core';
import { reactive, type FullInfoTipProps } from '@holders/core/react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { hasPopoverApi, hidePopover, placePopover, showPopover } from './placePopover.js';
import { partClass, useWidgetStyle } from './styling.js';

/** An ⓘ icon (part `icon`) that shows help in a bubble (part `bubble`) while it is hovered or
 *  focused. Uses the Popover API when available (and portals to `document.body` otherwise) so the
 *  bubble escapes overflow-clipped or transformed ancestors, and repositions on scroll/resize.
 *  Escape hides the bubble. */
export const InfoTip = reactive(function InfoTip(p: FullInfoTipProps) {
    const bubbleId = useId();
    const iconRef = useRef<HTMLSpanElement>(null);
    const bubbleRef = useRef<HTMLSpanElement>(null);
    const active = useRef({ hovered: false, focused: false });
    const [open, setOpen] = useState(false);
    const root = useWidgetStyle('InfoTip', p);

    useLayoutEffect(() => {
        const bubble = bubbleRef.current;
        if (open && bubble) {
            showPopover(bubble);
            const placeIfOutside = (e: Event) => {
                if (!(e.target instanceof Node && bubble.contains(e.target)) && iconRef.current) {
                    placePopover(bubble, iconRef.current.getBoundingClientRect());
                }
            };
            window.addEventListener('resize', placeIfOutside);
            window.addEventListener('scroll', placeIfOutside, true);
            return () => {
                window.removeEventListener('resize', placeIfOutside);
                window.removeEventListener('scroll', placeIfOutside, true);
                hidePopover(bubble);
            };
        }
    }, [open]);

    useLayoutEffect(() => {
        if (open && bubbleRef.current && iconRef.current) {
            placePopover(bubbleRef.current, iconRef.current.getBoundingClientRect());
        }
    });

    const usePopover = hasPopoverApi();
    const inheritedFont = !usePopover && open && iconRef.current && typeof getComputedStyle === 'function'
        ? getComputedStyle(iconRef.current).fontFamily
        : undefined;
    const bubble = open && (
        <span ref={bubbleRef} id={bubbleId} role="tooltip" className={partClass('bubble')}
              popover={usePopover ? 'manual' : undefined}>
            {p.children}
        </span>
    );
    const portalStyle = {
        ...root.style,
        ...(inheritedFont ? { fontFamily: inheritedFont } : undefined),
        display: 'contents',
    };
    const renderedBubble = bubble && !usePopover && typeof document !== 'undefined'
        ? createPortal(<span className={root.className} style={portalStyle}>{bubble}</span>, document.body)
        : bubble;

    return (
        <span {...root} id={p.id} onMouseEnter={() => setActive('hovered', true)}
              onMouseLeave={() => setActive('hovered', false)}>
            <span ref={iconRef} className={partClass('icon')} role="img" tabIndex={0} aria-label={t('More information')}
                  aria-describedby={open ? bubbleId : undefined} onFocus={() => setActive('focused', true)}
                  onBlur={() => setActive('focused', false)}
                  onKeyDown={e => {
                      if (e.key === 'Escape' && open) {
                          e.preventDefault();
                          setOpen(false);
                      }
                  }}>
                {infoIcon}
            </span>
            {renderedBubble}
        </span>
    );

    function setActive(kind: keyof typeof active.current, isActive: boolean) {
        active.current[kind] = isActive;
        setOpen(active.current.hovered || active.current.focused);
    }
});

/** The "Info" icon of Material Design. */
const infoIcon = (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m1 15h-2v-6h2zm0-8h-2V7h2z"/>
    </svg>
);
