import { t } from '@loyc/hydral';
import { type InfoTipProps, type PopupProps, reactive } from '@loyc/hydral/react';
import { mergeProps, pickAccessibilityProps } from '@loyc/hydral/impl';
import { useRef, type ReactNode, type RefObject } from 'react';

import { Box, Text } from '../../host/components.js';
import type { HostNode } from '../../host/nodes.js';
import { getAnchorNode, useOverlay, usePlacement } from '../hooks/overlays.js';
import { getStates, pickEvents, useFocused, useHovered, usePart, useWidgetStyle } from '../css/styling.js';

/** Content shown next to its anchor while `open` holds true, in a layer above the page. Escape
 *  (if nothing inside used it) or a press outside it and its anchor sets `open` to false, and the
 *  focus returns to where it was if it was inside. Its content is mounted only while it is shown. */
export const Popup = reactive(function Popup(p: PopupProps) {
    return p.open.get() ? <OpenPopup {...p}/> : null;
});

function OpenPopup(p: PopupProps) {
    const ref = useRef<HostNode>(null);
    const root = useWidgetStyle('Popup', p);
    const placement = usePlacement(p.anchor, p.beside);
    useOverlay(ref, { close: () => p.open.set(false), closeOnPressOutside: () => getAnchorNode(p.anchor) });
    return (
        <Box {...mergeProps(p.tuiBox, { ...pickEvents(p) })} {...pickAccessibilityProps(p)} ref={ref}
             id={p.id} layer="popup" style={{ ...root.style, ...placement.style }} onLayout={placement.onLayout}>
            {root.provideToBox(p.children)}
        </Box>
    );
}

/** An ⓘ (or its `icon`) whose children show in a bubble (part `bubble`, a layer) while the mouse
 *  hovers the icon or the bubble, while the icon has the focus, or while `tuiOpen` (which a Field
 *  sets when the user hovers it with F1). */
export const InfoTip = reactive(function InfoTip(p: InfoTipProps) {
    const [hovered, hoverEvents] = useHovered();
    const [focused, focusEvents] = useFocused();
    const open = hovered || focused || !!p.tuiOpen;
    const root = useWidgetStyle('InfoTip', p, getStates({ open, hover: hovered, focus: focused }));
    const anchor = useRef<HostNode>(null);
    const hasIcon = p.tuiIcon !== false;
    return (
        <Box {...pickAccessibilityProps(p)} ref={anchor} id={p.id} role="button" tabIndex={hasIcon ? 0 : undefined}
             aria-label={p.iconLabel ?? t('More information')} style={root.style}
             {...mergeProps(pickEvents(p), { ...hoverEvents, ...focusEvents })}>
            {hasIcon && (p.icon === undefined ? <Text style={root.textStyle}>ⓘ</Text> : root.provideToBox(p.icon))}
            {open && root.provideToBox(<Bubble anchor={anchor}>{p.children}</Bubble>)}
        </Box>
    );
});

function Bubble(p: { anchor: RefObject<HostNode | null>; children: ReactNode }) {
    const bubble = usePart('bubble');
    const placement = usePlacement(p.anchor);
    return (
        <Box layer="popup" role="tooltip" style={{ ...bubble.style, ...placement.style }} onLayout={placement.onLayout}>
            {bubble.provideToBox(p.children)}
        </Box>
    );
}
