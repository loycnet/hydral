import { c, reactive, type MenuProps, type MenuCommand } from '@loyc/hydral/react';
import { type MenuListProps, stopContextMenu } from '@loyc/hydral/impl';
import { mergeProps, useMenuItems } from '@loyc/hydral-html';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import MuiMenuList from '@mui/material/MenuList';
import Typography from '@mui/material/Typography';
import { Fragment, type KeyboardEvent } from 'react';

import { CheckIcon, ChevronRightIcon } from '../css/icons.js';
import { useMuiStyle } from '../css/styling.js';

/** A popup menu: a `c.Popup` (a MUI `Paper`) holding a MUI `MenuList` (class `h-MuiMenu`) of
 *  `MenuItem`s and `Divider`s. MUI's arrow keys, Home, End and typing move the focus; the other
 *  keys, and submenus (each another `c.Popup` beside its item), work as in the HTML head's Menu
 *  (see `useMenuItems`). */
export const Menu = reactive(function Menu(p: MenuProps) {
    return <MenuPopup {...p} closeAll={() => p.open.set(false)} isSubmenu={false} autoFocus/>;
});

function MenuPopup(p: MenuListProps) {
    return (
        <c.Popup open={p.open} anchor={p.anchor} beside={p.beside}>
            <MenuBody {...p}/>
        </c.Popup>
    );
}

/** The items of an open menu, and the submenu of one of them. */
const MenuBody = reactive(function MenuBody(p: MenuListProps) {
    const root = useMuiStyle('Menu', p);
    const menu = useMenuItems(p, { headMovesFocus: true });
    return (
        <MuiMenuList variant="menu" {...mergeProps(undefined, root, { onContextMenu: stopContextMenu })} id={p.id}
                     sx={{ minWidth: 160 }} disabledItemsFocusable onKeyDown={stopMenuKeyPropagation}>
            {p.items.map((item, i) => item === '-'
                ? <Divider key={i} role="separator" className="h-separator" sx={{ my: 1 }}/>
                : <Fragment key={i}>
                    {renderItem(item, i)}
                    {menu.getSubmenuProps(i) && <MenuPopup {...menu.getSubmenuProps(i)!}/>}
                </Fragment>)}
        </MuiMenuList>
    );

    function renderItem(item: MenuCommand, i: number) {
        const { checked, states } = menu.getItemState(i);
        const { onKeyDown, ...itemProps } = menu.getItemProps(i);
        return (
            // Disabled items stay focusable, so they get MUI's class but not its `disabled` prop, with
            // which MenuItem ignores keys
            <MenuItem {...itemProps} dense selected={states.includes('expanded')}
                      className={item.disabled ? 'h-item Mui-disabled' : 'h-item'}
                      onKeyDown={(e: KeyboardEvent) => {
                          onKeyDown(e);
                          // Keeps MenuItem from clicking itself for a key that the menu has used
                          if (e.defaultPrevented)
                              Object.assign(e, { defaultMuiPrevented: true });
                      }}>
                {menu.hasChecks &&
                    <ListItemIcon className="h-check">{checked && <CheckIcon fontSize="small"/>}</ListItemIcon>}
                {menu.hasIcons && <ListItemIcon className="h-icon">{item.icon}</ListItemIcon>}
                <ListItemText className="h-text">{item.label}</ListItemText>
                {item.shortcut !== undefined &&
                    <Typography variant="body2" className="h-shortcut" sx={{ color: 'text.secondary', ml: 3 }}>
                        {item.shortcut}
                    </Typography>}
                {item.submenu &&
                    <ChevronRightIcon fontSize="small" className="h-arrow" sx={{ ml: 1, color: 'text.secondary' }}/>}
            </MenuItem>
        );
    }
});

/** Stops handled keys and unmodified typing before React bubbles them through portals to parent
 *  MenuLists. MenuList calls this after its own handling; its type-ahead ignores
 *  `defaultPrevented`. Escape and Tab remain available to the overlay and browser. */
function stopMenuKeyPropagation(e: KeyboardEvent) {
    const hasModifier = e.ctrlKey || e.altKey || e.metaKey;
    if (e.defaultPrevented || !hasModifier && e.key.length === 1)
        e.stopPropagation();
}
