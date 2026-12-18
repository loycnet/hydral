import { t } from '@holders/core';
import { reactive, type FullInfoTipProps } from '@holders/core/react';
import { useId, useRef, useState } from 'react';

import { placePopover } from './placePopover.js';
import { partClass, useWidgetStyle } from './styling.js';

/** An ⓘ icon (part `icon`) that shows help in a bubble (part `bubble`) while it is hovered or
 *  focused. Escape hides the bubble. Adapted from agentic-react-chat's InfoTip. */
export const InfoTip = reactive(function InfoTip(p: FullInfoTipProps) {
    const bubbleId = useId();
    const iconRef = useRef<HTMLSpanElement>(null);
    const active = useRef({ hovered: false, focused: false });
    const [anchor, setAnchor] = useState<DOMRect>();
    const root = useWidgetStyle('InfoTip', p);
    return (
        <span {...root} id={p.id} onMouseEnter={() => setActive('hovered', true)}
              onMouseLeave={() => setActive('hovered', false)}>
            <span ref={iconRef} className={partClass('icon')} role="img" tabIndex={0} aria-label={t('More information')}
                  aria-describedby={anchor && bubbleId} onFocus={() => setActive('focused', true)}
                  onBlur={() => setActive('focused', false)}
                  onKeyDown={e => {
                      if (e.key === 'Escape' && anchor) {
                          e.preventDefault();
                          setAnchor(undefined);
                      }
                  }}>
                {infoIcon}
            </span>
            {anchor &&
                <span id={bubbleId} role="tooltip" className={partClass('bubble')}
                      ref={bubble => placePopover(bubble, anchor)}>
                    {p.children}
                </span>}
        </span>
    );

    function setActive(kind: keyof typeof active.current, isActive: boolean) {
        active.current[kind] = isActive;
        const isShown = active.current.hovered || active.current.focused;
        setAnchor(isShown ? iconRef.current?.getBoundingClientRect() : undefined);
    }
});

/** The "Info" icon of Material Design. */
const infoIcon = (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m1 15h-2v-6h2zm0-8h-2V7h2z"/>
    </svg>
);
