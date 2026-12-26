import { t } from '@loyc/hydral';
import {
    c, type ElementKeyEvent, m, reactive, type TabItem, type TabPanelsProps, type TabsProps, type TabStripProps,
} from '@loyc/hydral/react';
import {
    closeTab, getFlowAxis, getTabId, getTabKeyAction, mergeProps, pickAccessibilityProps,
} from '@loyc/hydral/impl';
import { Fragment, useId, useRef, type ReactNode } from 'react';

import { Box } from '../../host/components.js';
import type { HostNode } from '../../host/nodes.js';
import { getStates, PartText, pickEvents, useFocused, useHovered, usePart, useWidgetStyle } from '../css/styling.js';

/** An `m.TabStrip` followed by the `c.TabPanels` of its tabs, in a Box with the type `Tabs` and,
 *  if `vertical`, the state `vertical` (which puts the strip on the left). */
export const Tabs = reactive(function Tabs(p: TabsProps) {
    const idPrefix = useId();
    const root = useWidgetStyle('Tabs', p, p.vertical ? ['vertical'] : undefined);
    return (
        <Box {...pickAccessibilityProps(p)} id={p.id} style={root.style} {...pickEvents(p)}>
            {root.provideToBox(<>
                <m.TabStrip tabs={p.tabs} selected={p.selected} vertical={p.vertical} onClose={p.onClose}
                            atStart={p.atStart} atEnd={p.atEnd} idPrefix={idPrefix}/>
                <c.TabPanels tabs={p.tabs} selected={p.selected} keepMounted={p.keepMounted} idPrefix={idPrefix}/>
            </>)}
        </Box>
    );
});

/** A row of tabs (a column, if `vertical`) over a line (the strip's border): `Name │ Other`. The part
 *  `tabs` holds them, between parts `adornment` with the state `start` or `end` for `atStart` and
 *  `atEnd`. Each tab is a focusable part `tab`, with the states `selected`, `focus` and `hover`, holding the
 *  parts `icon`, `text` and, if it is closable, `close` (×, which closes it when clicked); parts
 *  `divider` (│) separate the tabs of a row. Selection follows the focus, and only the selected
 *  tab is in the Tab order. The keys are the core's (`getTabKeyAction`): arrow keys, Home and End
 *  select another tab, and Delete closes a closable one. */
export const TabStrip = reactive(function TabStrip(p: TabStripProps) {
    const root = useWidgetStyle('TabStrip', p, p.vertical ? ['vertical'] : undefined);
    const tabsPart = root.part('tabs');
    const tabNodes = useRef<Array<HostNode | null>>([]);
    const selected = p.selected.get();
    const focusable = Math.max(0, p.tabs.findIndex(tab => tab.id === selected));
    return (
        <Box id={p.id} style={root.style} {...pickEvents(p)}>
            {root.provideToBox(<>
                {renderAdornment(p.atStart, 'start')}
                <Box {...pickAccessibilityProps(p)} role="tablist"
                     aria-orientation={p.vertical ? 'vertical' : 'horizontal'} style={tabsPart.style}>
                    {tabsPart.provideToBox(p.tabs.map((tab, i) =>
                        <Fragment key={tab.id}>
                            {i > 0 && !p.vertical && <PartText part="divider" aria-hidden>│</PartText>}
                            <Tab tab={tab} isSelected={tab.id === selected}
                                 nodeRef={node => tabNodes.current[i] = node} id={getTabId(p.idPrefix, 'tab', i)}
                                 aria-controls={tab.panelId ?? getTabId(p.idPrefix, 'panel', i)}
                                 tabIndex={i === focusable ? 0 : -1} onClick={() => p.selected.set(tab.id)}
                                 onClose={() => closeTab(p, tab.id)} onKeyDown={e => onKeyDown(e, i)}/>
                        </Fragment>))}
                </Box>
                {renderAdornment(p.atEnd, 'end')}
            </>)}
        </Box>
    );

    function renderAdornment(content: ReactNode, state: string) {
        const adornment = root.part('adornment', [state]);
        return content !== undefined && <Box style={adornment.style}>{adornment.provideToBox(content)}</Box>;
    }

    function onKeyDown(e: ElementKeyEvent, index: number) {
        const action = getTabKeyAction(p.tabs, index, e.key, getFlowAxis(!!p.vertical, false));
        if (action) {
            e.preventDefault();
            if ('close' in action) {
                closeTab(p, p.tabs[action.close].id);
            } else {
                p.selected.set(p.tabs[action.select].id);
                tabNodes.current[action.select]?.focus();
            }
        }
    }
});

/** A tab of a TabStrip. Keyboard users close tabs with Delete, so its × is not focusable. */
function Tab({ tab, isSelected, nodeRef, onClose, ...p }: Parameters<typeof Box>[0] & {
    tab: TabItem; isSelected: boolean; nodeRef(node: HostNode | null): void; onClose(): void;
}) {
    const [focused, focusEvents] = useFocused();
    const [hovered, hoverEvents] = useHovered();
    const styled = usePart('tab', getStates({ selected: isSelected, focus: focused, hover: hovered }));
    return (
        <Box {...mergeProps(p, { ...focusEvents, ...hoverEvents })} ref={nodeRef} role="tab" aria-selected={isSelected}
             aria-keyshortcuts={tab.closable ? 'Delete' : undefined} style={styled.style}>
            {styled.provideToBox(<>
                {tab.icon !== undefined && <PartText part="icon">{tab.icon}</PartText>}
                <PartText part="text">{tab.label}</PartText>
                {tab.closable &&
                    <PartText part="close" aria-hidden aria-label={t('Close')}
                              onClick={e => {
                                  e.stopPropagation(); // does not select the tab
                                  onClose();
                              }}>
                        ×
                    </PartText>}
            </>)}
        </Box>
    );
}

/** The panels of tabs: a Box with the part `panel` for the selected tab, or for every tab if
 *  `keepMounted`, with `display: 'none'` on the others, in a `c.Scroller` that scrolls them when
 *  they are taller than the room they get (as `overflow: auto` does in the HTML head). */
export const TabPanels = reactive(function TabPanels(p: TabPanelsProps) {
    const root = useWidgetStyle('TabPanels', p);
    const panel = root.part('panel');
    const selected = p.selected.get();
    return (
        <Box {...pickAccessibilityProps(p)} id={p.id} style={root.style} {...pickEvents(p)}>
            {root.provideToBox(<c.Scroller sizing="fit" direction="vertical">
                {p.tabs.map((tab, i) => (p.keepMounted || tab.id === selected) &&
                    <Box key={tab.id} role="tabpanel" id={tab.panelId ?? getTabId(p.idPrefix, 'panel', i)}
                         aria-labelledby={getTabId(p.idPrefix, 'tab', i)}
                         style={tab.id === selected ? panel.style : { ...panel.style, display: 'none' }}>
                        {panel.provideToBox(tab.content)}
                    </Box>)}
            </c.Scroller>)}
        </Box>
    );
});
