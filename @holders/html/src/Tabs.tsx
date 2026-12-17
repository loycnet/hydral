import {
    c, getTabKeyAction, m, reactive, type FullTabPanelsProps, type FullTabsProps, type FullTabStripProps,
} from '@holders/core/react';
import { useId, useRef, type KeyboardEvent } from 'react';

import { partClass, useWidgetStyle } from './styling.js';

/** An `m.TabStrip` followed by the `c.TabPanels` of its tabs, in an element with the class
 *  `h-Tabs` and, if `vertical`, the state `vertical` (which puts the strip on the left). */
export const Tabs = reactive(function Tabs(p: FullTabsProps) {
    const idPrefix = useId();
    const root = useWidgetStyle('Tabs', p, p.vertical ? ['vertical'] : undefined);
    return (
        <div {...p.htmlDiv} {...root} id={p.id}>
            <m.TabStrip tabs={p.tabs} selected={p.selected} vertical={p.vertical} onClose={p.onClose}
                        idPrefix={idPrefix}/>
            <c.TabPanels tabs={p.tabs} selected={p.selected} keepMounted={p.keepMounted} idPrefix={idPrefix}/>
        </div>
    );
});

/** A row of tabs (a column, if `vertical`): `<button>`s with the part `tab` and, on the selected
 *  one, the state `selected`. Inside a tab are the parts `icon`, `text` and, if it is closable,
 *  `close`. Selection follows the focus, and only the selected tab is in the tab order. */
export const TabStrip = reactive(function TabStrip(p: FullTabStripProps) {
    const root = useWidgetStyle('TabStrip', p, p.vertical ? ['vertical'] : undefined);
    const tabElements = useRef<Array<HTMLButtonElement | null>>([]);
    const selected = p.selected.get();
    const focusable = Math.max(0, p.tabs.findIndex(tab => tab.id === selected));
    return (
        <div {...root} id={p.id} role="tablist" aria-orientation={p.vertical ? 'vertical' : 'horizontal'}>
            {p.tabs.map((tab, i) =>
                <button key={tab.id} type="button" role="tab" ref={element => { tabElements.current[i] = element; }}
                        id={getTabId(p.idPrefix, 'tab', i)} aria-controls={getTabId(p.idPrefix, 'panel', i)}
                        aria-selected={tab.id === selected} tabIndex={i === focusable ? 0 : -1}
                        className={partClass('tab')} data-state={tab.id === selected ? 'selected' : undefined}
                        aria-keyshortcuts={tab.closable ? 'Delete' : undefined}
                        onClick={() => p.selected.set(tab.id)} onKeyDown={e => onKeyDown(e, i)}>
                    {tab.icon !== undefined && <span className={partClass('icon')}>{tab.icon}</span>}
                    <span className={partClass('text')}>{tab.label}</span>
                    {tab.closable &&
                        // Keyboard users close tabs with Delete, so this is not a button of its own
                        <span className={partClass('close')} aria-hidden="true" title="Close"
                              onClick={e => {
                                  e.stopPropagation(); // does not select the tab
                                  p.onClose?.(tab.id);
                              }}>
                            ×
                        </span>}
                </button>)}
        </div>
    );

    function onKeyDown(e: KeyboardEvent, index: number) {
        const action = getTabKeyAction(p.tabs, index, e.key, !!p.vertical);
        if (action) {
            e.preventDefault();
            if ('close' in action) {
                p.onClose?.(p.tabs[action.close].id);
            } else {
                p.selected.set(p.tabs[action.select].id);
                tabElements.current[action.select]?.focus();
            }
        }
    }
});

/** The panels of tabs: an element with the part `panel` for the selected tab, or for every tab
 *  if `keepMounted` (with `hidden` on the others). */
export const TabPanels = reactive(function TabPanels(p: FullTabPanelsProps) {
    const root = useWidgetStyle('TabPanels', p);
    const selected = p.selected.get();
    return (
        <div {...root} id={p.id}>
            {p.tabs.map((tab, i) => (p.keepMounted || tab.id === selected) &&
                <div key={tab.id} role="tabpanel" id={getTabId(p.idPrefix, 'panel', i)}
                     aria-labelledby={getTabId(p.idPrefix, 'tab', i)} tabIndex={0} className={partClass('panel')}
                     hidden={tab.id !== selected}>
                    {tab.content}
                </div>)}
        </div>
    );
});

/** The `id` of a tab or of its panel, if the strip and the panels share an `idPrefix`. */
function getTabId(idPrefix: string | undefined, kind: 'tab' | 'panel', index: number): string | undefined {
    return idPrefix && `${idPrefix}-${kind}-${index}`;
}
