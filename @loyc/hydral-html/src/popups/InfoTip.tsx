import { t } from '@loyc/hydral';
import { reactive, type InfoTipProps } from '@loyc/hydral/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';

import { infoTipCss } from '../css/defaultCss.js';
import { hasPopoverApi, hidePopover, placePopover, showPopover } from '../basics/placePopover.js';
import { installCss, partClass, useWidgetStyle } from '../css/styling.js';

/** How long the bubble stays after the pointer leaves, so that it can move into the bubble. */
const hideDelayMs = 150;

/** An ⓘ icon (part `icon`) that shows help in a bubble (part `bubble`) while it or the bubble is
 *  hovered or has the focus; the bubble stays for a moment after the pointer leaves, so that the
 *  pointer can move into it, e.g. to click a button there. Uses the Popover API when available
 *  (and portals to `document.body` otherwise) so the bubble escapes overflow-clipped or
 *  transformed ancestors, and repositions on scroll/resize. Escape hides the bubble. */
export const InfoTip = reactive(function InfoTip(p: InfoTipProps) {
    const bubbleId = useId();
    const rootRef = useRef<HTMLSpanElement>(null);
    const iconRef = useRef<HTMLSpanElement>(null);
    const bubbleRef = useRef<HTMLSpanElement>(null);
    const active = useRef({ hovered: false, focused: false });
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [open, setOpen] = useState(false);
    installCss(infoTipCss);
    const root = useWidgetStyle('InfoTip', p);
    useEffect(() => () => clearTimeout(hideTimer.current), []);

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
    const activity = {
        onMouseEnter: () => setActive('hovered', true),
        onMouseLeave: (e: MouseEvent) => setActive('hovered', isInside(e.relatedTarget)),
        onFocus: () => setActive('focused', true),
        onBlur: (e: FocusEvent) => setActive('focused', isInside(e.relatedTarget)),
    };
    const renderedBubble = bubble && !usePopover && typeof document !== 'undefined'
        // React's events pass from the portal to the root, but Preact's do not
        ? createPortal(
            <span className={root.className} style={portalStyle} {...activity}>{bubble}</span>, document.body)
        : bubble;

    return (
        <span ref={rootRef} {...root} id={p.id} {...activity}>
            <span ref={iconRef} className={partClass('icon')} role="img" tabIndex={0}
                  aria-label={p.iconLabel ?? t('More information')} aria-describedby={open ? bubbleId : undefined}
                  onKeyDown={e => {
                      if (e.key === 'Escape' && open) {
                          e.preventDefault();
                          active.current = { hovered: false, focused: false };
                          clearTimeout(hideTimer.current);
                          setOpen(false);
                      }
                  }}>
                {p.icon ?? infoIcon}
            </span>
            {renderedBubble}
        </span>
    );

    function setActive(kind: keyof typeof active.current, isActive: boolean) {
        active.current[kind] = isActive;
        clearTimeout(hideTimer.current);
        if (isActive) {
            setOpen(true);
        } else if (!active.current.hovered && !active.current.focused) {
            if (kind === 'hovered')
                hideTimer.current = setTimeout(() => setOpen(false), hideDelayMs);
            else
                setOpen(false);
        }
    }
    // Whether the pointer or the focus moved to the icon or the bubble, which may be portaled outside the root
    function isInside(target: EventTarget | null) {
        return target instanceof Node && !!(rootRef.current?.contains(target) || bubbleRef.current?.contains(target));
    }
});

/** The "Info" icon of Material Design. */
const infoIcon = (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m1 15h-2v-6h2zm0-8h-2V7h2z"/>
    </svg>
);
