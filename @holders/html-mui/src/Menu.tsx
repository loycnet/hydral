import { c, reactive, type FullMenuProps, type MenuCommand } from '@holders/core/react';
import { mergeProps, stopContextMenu, useMenuItems, type MenuListProps } from '@holders/html';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import MuiMenuList from '@mui/material/MenuList';
import Typography from '@mui/material/Typography';
import { Fragment, type KeyboardEvent } from 'react';

import { CheckIcon, ChevronRightIcon } from './icons.js';
import { useMuiStyle } from './styling.js';

/** A popup menu: a `c.Popup` (a MUI `Paper`) holding a MUI `MenuList` (class `h-MuiMenu`) of
 *  `MenuItem`s and `Divider`s. It behaves as the HTML head's Menu does (see `useMenuItems`), not as
 *  MUI's: a submenu is another `c.Popup` beside its item. */
export const Menu = reactive(function Menu(p: FullMenuProps) {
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
    const menu = useMenuItems(p);
    return (
        <MuiMenuList variant="menu" {...mergeProps(undefined, root, { onContextMenu: stopContextMenu })} id={p.id}
                     sx={{ minWidth: 160 }}>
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
                          // Keeps MenuItem from clicking itself, and MenuList from moving the focus, for
                          // a key that the menu has used
                          if (e.defaultPrevented) {
                              Object.assign(e, { defaultMuiPrevented: true });
                              e.stopPropagation();
                          }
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
