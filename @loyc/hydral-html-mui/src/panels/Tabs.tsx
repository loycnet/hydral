import { t } from '@loyc/hydral';
import { reactive, type TabStripProps } from '@loyc/hydral/react';
import { closeTab, getTabId, getTabKeyAction, splitAccessibilityProps } from '@loyc/hydral/impl';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { mergeSlotProps } from '@mui/material/utils';
import type { KeyboardEvent, ReactNode } from 'react';

import { CloseIcon } from '../css/icons.js';
import { useMuiStyle } from '../css/styling.js';

/** A row of tabs (a column, if `vertical`): MUI `Tabs`, which scroll when they do not fit, of MUI
 *  `Tab`s (part `tab`), in a part `tabs` between parts `adornment` with the state `start` or `end`
 *  for `atStart` and `atEnd`. Selection follows the focus, which MUI's arrow keys, Home and End move.
 *  A closable tab ends with a close icon (part `close`); keyboard users close it with Delete. */
export const TabStrip = reactive(function TabStrip(p: TabStripProps) {
    const [accessibility, rest] = splitAccessibilityProps(p);
    const root = useMuiStyle('TabStrip', rest, p.vertical ? ['vertical'] : undefined);
    const selected = p.selected.get();
    const index = p.tabs.findIndex(tab => tab.id === selected);
    return (
        <Box {...root} id={p.id} sx={p.vertical ? verticalSx : horizontalSx}>
            {renderAdornment(p.atStart, 'start')}
            <Tabs value={index >= 0 ? index : false}
                  orientation={p.vertical ? 'vertical' : 'horizontal'} variant="scrollable" scrollButtons="auto"
                  sx={tabsSx} selectionFollowsFocus {...p.muiTabs}
                  slotProps={{
                      ...p.muiTabs?.slotProps,
                      list: mergeSlotProps(p.muiTabs?.slotProps?.list,
                                           { ...accessibility, role: 'tablist', className: 'h-tabs' }),
                  }}
                  onChange={(_, i: number) => p.selected.set(p.tabs[i].id)}>
                {p.tabs.map((tab, i) =>
                    <Tab key={tab.id} value={i} id={getTabId(p.idPrefix, 'tab', i)} className="h-tab"
                         aria-controls={tab.panelId ?? getTabId(p.idPrefix, 'panel', i)}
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
                                          closeTab(p, tab.id);
                                      }}>
                                     <CloseIcon sx={{ fontSize: 16 }}/>
                                 </Box>}
                         </>}/>)}
            </Tabs>
            {renderAdornment(p.atEnd, 'end')}
        </Box>
    );

    function renderAdornment(content: ReactNode, state: string) {
        return content !== undefined &&
            <Box className="h-adornment" data-state={state} sx={adornmentSx}>{content}</Box>;
    }

    function onKeyDown(e: KeyboardEvent, index: number) {
        // Without an axis, getTabKeyAction leaves the arrow keys, Home and End to MUI's Tabs
        const action = getTabKeyAction(p.tabs, index, e.key);
        if (action && 'close' in action) {
            e.preventDefault();
            closeTab(p, p.tabs[action.close].id);
        }
    }
});

const stripSx = { display: 'flex', flexShrink: 0, borderColor: 'divider' };
const horizontalSx = { ...stripSx, borderBottom: 1 };
const verticalSx = { ...stripSx, flexDirection: 'column', borderRight: 1 };
// The tabs scroll in the room that the adornments leave. Tabs whose icon is at the start are as tall
// as those without (MUI makes them 72px tall).
const tabsSx = { minWidth: 0, minHeight: 0, '& .MuiTab-root': { minHeight: 48 } };
const adornmentSx = {
    display: 'flex', flexDirection: 'inherit', alignItems: 'center', gap: 1, p: 1,
    '&[data-state="end"]': { flex: '1 0 auto', justifyContent: 'flex-end' },
};
const closeSx = {
    display: 'inline-flex', ml: 0.75, mr: -1, p: '2px', borderRadius: '50%',
    '&:hover': { backgroundColor: 'action.hover' },
};
