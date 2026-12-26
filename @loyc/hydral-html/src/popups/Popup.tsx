import { type PopupProps, reactive } from '@loyc/hydral/react';
import { mergeRefs } from '@loyc/hydral/impl';
import { useRef } from 'react';

import { popupCss } from '../css/defaultCss.js';
import { hasPopoverApi } from '../basics/placePopover.js';
import { installCss, mergeProps, useWidgetStyle } from '../css/styling.js';
import { usePopup } from '../hooks/usePopup.js';

export { getEdgeRect } from '@loyc/hydral/impl';

/** Content shown next to its anchor while `open` holds true, in the browser's top layer if the
 *  browser has the Popover API (otherwise as a `position: fixed` element). Its content is
 *  mounted only while it is open. */
export const Popup = reactive(function Popup(p: PopupProps) {
    return p.open.get() ? <OpenPopup {...p}/> : null;
});

function OpenPopup(p: PopupProps) {
    const ref = useRef<HTMLDivElement>(null);
    installCss(popupCss);
    const root = useWidgetStyle('Popup', p);
    const isShown = usePopup(p, ref);
    return (
        <div {...mergeProps(p.htmlDiv, root)} id={p.id} ref={mergeRefs(ref, p.htmlDiv?.ref)}
             popover={hasPopoverApi() ? 'manual' : undefined}>
            {isShown && p.children}
        </div>
    );
}
