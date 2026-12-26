import { t } from '@loyc/hydral';
import { c, m, reactive, type TabPanelsProps, type TabsProps, type TabStripProps } from '@loyc/hydral/react';
import { closeTab, getFlowAxis, getTabId, getTabKeyAction, splitAccessibilityProps } from '@loyc/hydral/impl';
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

import { tabPanelsCss, tabStripCss, tabsCss } from '../css/defaultCss.js';
import { isRtl } from '../basics/measuring.js';
import { installCss, mergeProps, partClass, useWidgetStyle } from '../css/styling.js';

/** An `m.TabStrip` followed by the `c.TabPanels` of its tabs, in an element with the class
 *  `h-Tabs` and, if `vertical`, the state `vertical` (which puts the strip on the left). */
export const Tabs = reactive(function Tabs(p: TabsProps) {
    const idPrefix = useId();
    installCss(tabsCss);
    const root = useWidgetStyle('Tabs', p, p.vertical ? ['vertical'] : undefined);
    return (
        <div {...mergeProps(p.htmlDiv, root)} id={p.id}>
            <m.TabStrip tabs={p.tabs} selected={p.selected} vertical={p.vertical} onClose={p.onClose}
                        atStart={p.atStart} atEnd={p.atEnd} idPrefix={idPrefix}/>
            <c.TabPanels tabs={p.tabs} selected={p.selected} keepMounted={p.keepMounted} idPrefix={idPrefix}/>
        </div>
    );
});

/** A row of tabs (a column, if `vertical`): the part `tabs`, between parts `adornment` with the state
 *  `start` or `end` for `atStart` and `atEnd`, holds `<button>`s with the part `tab` and, on the selected
 *  one, the state `selected`. Inside a tab are the parts `icon`, `text` and, if it is closable,
 *  `close`. Selection follows the focus, and only the selected tab is in the tab order. */
export const TabStrip = reactive(function TabStrip(p: TabStripProps) {
    const [accessibility, rest] = splitAccessibilityProps(p);
    installCss(tabStripCss);
    const root = useWidgetStyle('TabStrip', rest, p.vertical ? ['vertical'] : undefined);
    const tabElements = useRef<Array<HTMLButtonElement | null>>([]);
    const selected = p.selected.get();
    const focusable = Math.max(0, p.tabs.findIndex(tab => tab.id === selected));
    return (
        <div {...root} id={p.id}>
            {renderAdornment(p.atStart, 'start')}
            <div {...accessibility} role="tablist" aria-orientation={p.vertical ? 'vertical' : 'horizontal'}
                 className={partClass('tabs')}>
                {p.tabs.map((tab, i) =>
                    <button key={tab.id} type="button" role="tab" id={getTabId(p.idPrefix, 'tab', i)}
                            ref={element => { tabElements.current[i] = element; }}
                            aria-controls={tab.panelId ?? getTabId(p.idPrefix, 'panel', i)}
                            aria-selected={tab.id === selected} tabIndex={i === focusable ? 0 : -1}
                            className={partClass('tab')} data-state={tab.id === selected ? 'selected' : undefined}
                            aria-keyshortcuts={tab.closable ? 'Delete' : undefined}
                            onClick={() => p.selected.set(tab.id)} onKeyDown={e => onKeyDown(e, i)}>
                        {tab.icon !== undefined && <span className={partClass('icon')}>{tab.icon}</span>}
                        <span className={partClass('text')}>{tab.label}</span>
                        {tab.closable &&
                            // Keyboard users close tabs with Delete, so this is not a button of its own
                            <span className={partClass('close')} aria-hidden="true" title={t('Close')}
                                  onClick={e => {
                                      e.stopPropagation(); // does not select the tab
                                      closeTab(p, tab.id);
                                  }}>
                                ×
                            </span>}
                    </button>)}
            </div>
            {renderAdornment(p.atEnd, 'end')}
        </div>
    );

    function renderAdornment(content: ReactNode, state: string) {
        return content !== undefined && <div className={partClass('adornment')} data-state={state}>{content}</div>;
    }

    function onKeyDown(e: KeyboardEvent, index: number) {
        const action = getTabKeyAction(p.tabs, index, e.key, getFlowAxis(!!p.vertical, isRtl(e.currentTarget)));
        if (action) {
            e.preventDefault();
            if ('close' in action) {
                closeTab(p, p.tabs[action.close].id);
            } else {
                p.selected.set(p.tabs[action.select].id);
                tabElements.current[action.select]?.focus();
            }
        }
    }
});

/** The panels of tabs: an element with the part `panel` for the selected tab, or for every tab
 *  if `keepMounted` (with `hidden` on the others). */
export const TabPanels = reactive(function TabPanels(p: TabPanelsProps) {
    installCss(tabPanelsCss);
    const root = useWidgetStyle('TabPanels', p);
    const selected = p.selected.get();
    return (
        <div {...root} id={p.id}>
            {p.tabs.map((tab, i) => (p.keepMounted || tab.id === selected) &&
                <div key={tab.id} role="tabpanel" id={tab.panelId ?? getTabId(p.idPrefix, 'panel', i)}
                     aria-labelledby={getTabId(p.idPrefix, 'tab', i)} tabIndex={0} className={partClass('panel')}
                     hidden={tab.id !== selected}>
                    {tab.content}
                </div>)}
        </div>
    );
});
