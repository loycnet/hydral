import { type MenuListProps, type MenuLogic, useMenu } from '@loyc/hydral/impl';
import type { KeyboardEvent } from 'react';

import { isRtl } from '../basics/measuring.js';

/** The behavior of an open menu's items (see `useMenu`), for heads that render them as HTML. Give
 *  each command's element `getItemProps(i)`, and render a submenu after it with
 *  `getSubmenuProps(i)` if that is defined. */
export function useMenuItems(p: MenuListProps, options?: { headMovesFocus?: boolean }) {
    const menu: MenuLogic<HTMLElement> = useMenu(p, options);
    return {
        ...menu,
        /** The attributes and handlers of the element of command number `i`. */
        getItemProps(i: number) {
            return {
                ref: (element: HTMLElement | null) => menu.setElement(i, element),
                tabIndex: -1,
                ...menu.getItemAria(i),
                onKeyDown(e: KeyboardEvent) {
                    // The overlay stack handles Escape even with focus in a hovered submenu's
                    // parent
                    if (e.key !== 'Escape')
                        menu.onKey(e, i, isRtl(e.currentTarget));
                },
                // Also when the head moved the focus
                onFocus: () => menu.onFocus(i),
                onMouseEnter: () => menu.onHover(i),
                onClick: () => menu.onClick(i),
            };
        },
    };
}
