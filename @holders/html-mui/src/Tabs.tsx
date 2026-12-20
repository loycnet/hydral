import { t } from '@holders/core';
import { getTabId, getTabKeyAction, reactive, type FullTabStripProps } from '@holders/core/react';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useRef, type KeyboardEvent } from 'react';

import { CloseIcon } from './icons.js';
import { useMuiStyle } from './styling.js';

/** A row of tabs (a column, if `vertical`): MUI `Tabs`, which scroll when they do not fit, of MUI
 *  `Tab`s (part `tab`). Selection follows the focus, which arrow keys, Home and End move (as the
 *  HTML head's do, from the tab that gets the key). A closable tab ends with a close icon (part
 *  `close`); keyboard users close it with Delete. */
export const TabStrip = reactive(function TabStrip(p: FullTabStripProps) {
    const root = useMuiStyle('TabStrip', p, p.vertical ? ['vertical'] : undefined);
    const selected = p.selected.get();
    const index = p.tabs.findIndex(tab => tab.id === selected);
    const tabElements = useRef<Array<HTMLElement | null>>([]);
    return (
        <Tabs {...root} id={p.id} value={index >= 0 ? index : false} orientation={p.vertical ? 'vertical' : 'horizontal'}
              variant="scrollable" scrollButtons="auto" sx={p.vertical ? verticalSx : horizontalSx} {...p.muiTabs}
              onChange={(_, i: number) => p.selected.set(p.tabs[i].id)}>
            {p.tabs.map((tab, i) =>
                <Tab key={tab.id} value={i} id={getTabId(p.idPrefix, 'tab', i)} className="h-tab"
                     ref={element => { tabElements.current[i] = element; }}
                     aria-controls={getTabId(p.idPrefix, 'panel', i)}
                     aria-keyshortcuts={tab.closable ? 'Delete' : undefined}
                     icon={tab.icon !== undefined ? <span className="h-icon">{tab.icon}</span> : undefined}
                     iconPosition="start" onKeyDown={e => onKeyDown(e, i)}
                     label={<>
                         {tab.label}
                         {tab.closable &&
                             // Keyboard users close tabs with Delete, so this is not a button of its own
                             <Box component="span" className="h-close" aria-hidden="true" title={t('Close')}
                                  sx={closeSx} onMouseDown={e => e.stopPropagation()}
                                  onClick={e => {
                                      e.stopPropagation(); // does not select the tab
                                      p.onClose?.(tab.id);
                                  }}>
                                 <CloseIcon sx={{ fontSize: 16 }}/>
                             </Box>}
                     </>}/>)}
        </Tabs>
    );

    function onKeyDown(e: KeyboardEvent, index: number) {
        const action = getTabKeyAction(p.tabs, index, e.key, !!p.vertical);
        if (action) {
            e.preventDefault();
            e.stopPropagation(); // MUI's Tabs would move the focus again
            if ('close' in action) {
                p.onClose?.(p.tabs[action.close].id);
            } else {
                p.selected.set(p.tabs[action.select].id);
                tabElements.current[action.select]?.focus();
            }
        }
    }
});

// Tabs have `overflow: hidden`, so a column such as `c.Tabs` would shrink them below their height.
// Tabs whose icon is at the start are as tall as those without (MUI makes them 72px tall).
const stripSx = { flexShrink: 0, '& .MuiTab-root': { minHeight: 48 } };
const horizontalSx = { ...stripSx, borderBottom: 1, borderColor: 'divider' };
const verticalSx = { ...stripSx, borderRight: 1, borderColor: 'divider' };
const closeSx = {
    display: 'inline-flex', ml: 0.75, mr: -1, p: '2px', borderRadius: '50%',
    '&:hover': { backgroundColor: 'action.hover' },
};
