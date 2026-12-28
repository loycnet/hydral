import { t } from '@loyc/hydral';
import {
    c, m, reactive, type TabItem, type TabPanelsProps, type TabsProps, type TabStripProps,
} from '@loyc/hydral/react';
import {
    closeTab, getFlowAxis, getNodeText, getStates, getTabId, getTabKeyAction, splitAccessibilityProps, useFocused,
} from '@loyc/hydral/impl';
import { useId, useRef, type ReactNode } from 'react';
import { I18nManager, ScrollView, type HostInstance, type KeyDownEvent } from 'react-native';

import { Pressable, Text, View } from '../basics/animatable.js';
import { usePressed } from '../hooks/usePressed.js';
import { PartText, PartView, usePart, useWidgetStyle } from '../css/styling.js';
import { claimTap, mergeProps, toNativeAccessibilityProps, useWidgetEvents } from '../hooks/events.js';

/** An `m.TabStrip` followed by the `c.TabPanels` of its tabs, in a View with the type `Tabs` and,
 *  if `vertical`, the state `vertical` (which puts the strip on the left). */
export const Tabs = reactive(function Tabs(p: TabsProps) {
    const idPrefix = useId();
    const root = useWidgetStyle('Tabs', p, p.vertical ? ['vertical'] : undefined);
    const events = useWidgetEvents(p);
    return (
        <View {...mergeProps(p.nativeView, events)} nativeID={p.id} style={root.view}>
            {root.provideToView(<>
                <m.TabStrip tabs={p.tabs} selected={p.selected} vertical={p.vertical} onClose={p.onClose}
                            atStart={p.atStart} atEnd={p.atEnd} idPrefix={idPrefix}/>
                <c.TabPanels tabs={p.tabs} selected={p.selected} keepMounted={p.keepMounted} idPrefix={idPrefix}/>
            </>)}
        </View>
    );
});

/** A row of tabs that scrolls sideways (a column that scrolls down, if `vertical`), the part `tabs`,
 *  between parts `adornment` with the state `start` or `end` for `atStart` and `atEnd`: Pressables
 *  with the role `tab` and the part `tab`, with the states `selected`, `pressed` and `focus`.
 *  Inside a tab are the parts `icon`, `text` and, if it is closable, `close`, a button that calls
 *  `onClose`; screen readers offer it as the tab's action "Close" instead. With a hardware
 *  keyboard, the keys work as in the HTML head. */
export const TabStrip = reactive(function TabStrip(p: TabStripProps) {
    const [accessibility, rest] = splitAccessibilityProps(p);
    const root = useWidgetStyle('TabStrip', rest, p.vertical ? ['vertical'] : undefined);
    const tabsPart = root.part('tabs');
    const tabElements = useRef<Array<HostInstance | null>>([]);
    const selected = p.selected.get();
    const events = useWidgetEvents(rest);
    return (
        <View {...events} nativeID={p.id} style={root.view}>
            {root.provideToView(<>
                {renderAdornment(p.atStart, 'start')}
                {/* A ScrollView grows by default, which would take room from the adornment at the end */}
                <ScrollView {...toNativeAccessibilityProps(accessibility)} role="tablist" horizontal={!p.vertical}
                            showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
                            style={{ flexGrow: 0, ...tabsPart.view }}>
                    {tabsPart.provideToView(p.tabs.map((tab, i) =>
                        <Tab key={tab.id} elementRef={element => { tabElements.current[i] = element; }} tab={tab}
                             isSelected={tab.id === selected} nativeID={getTabId(p.idPrefix, 'tab', i)}
                             onPress={() => p.selected.set(tab.id)} onClose={() => closeTab(p, tab.id)}
                             onKeyDown={e => onKeyDown(e, i)}/>))}
                </ScrollView>
                {renderAdornment(p.atEnd, 'end')}
            </>)}
        </View>
    );

    function renderAdornment(content: ReactNode, state: string) {
        const adornment = root.part('adornment', [state]);
        return content !== undefined && <View style={adornment.view}>{adornment.provideToView(content)}</View>;
    }

    function onKeyDown(e: KeyDownEvent, index: number) {
        const action = getTabKeyAction(p.tabs, index, e.nativeEvent.key, getFlowAxis(!!p.vertical, I18nManager.isRTL));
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

/** The panels of tabs, which scroll if they are taller than their room: a View with the part `panel`
 *  for the selected tab, or for every tab if `keepMounted` (with `display: 'none'` on the others). */
export const TabPanels = reactive(function TabPanels(p: TabPanelsProps) {
    const root = useWidgetStyle('TabPanels', p);
    const panel = root.part('panel');
    const selected = p.selected.get();
    const events = useWidgetEvents(p);
    return (
        <ScrollView {...events} nativeID={p.id} style={root.view} contentContainerStyle={{ flexGrow: 1 }}
                    nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {p.tabs.map((tab, i) => (p.keepMounted || tab.id === selected) &&
                // iOS cannot refer to the tab, so the tab's text names the panel
                <View key={tab.id} role="tabpanel" nativeID={tab.panelId ?? getTabId(p.idPrefix, 'panel', i)}
                      aria-label={getNodeText(tab.label)}
                      style={tab.id === selected ? panel.view : [panel.view, { display: 'none' }]}>
                    {panel.provideToView(tab.content)}
                </View>)}
        </ScrollView>
    );
});

interface TabProps {
    elementRef(element: HostInstance | null): void;
    tab: TabItem;
    isSelected: boolean;
    nativeID: string | undefined;
    onPress(): void;
    onClose(): void;
    onKeyDown(e: KeyDownEvent): void;
}

const Tab = reactive(function Tab({ tab, ...p }: TabProps) {
    const [pressed, pressEvents] = usePressed();
    const [focused, focusEvents] = useFocused();
    const part = usePart('tab', getStates({ selected: p.isSelected, pressed, focus: focused }));
    return (
        <Pressable ref={p.elementRef} {...pressEvents} {...focusEvents} nativeID={p.nativeID} role="tab"
                   aria-selected={p.isSelected} style={part.view} onPress={claimTap(p.onPress)} onKeyDown={p.onKeyDown}
                   accessibilityActions={tab.closable ? [{ name: 'close', label: t('Close') }] : undefined}
                   onAccessibilityAction={e => {
                       if (e.nativeEvent.actionName === 'close')
                           p.onClose();
                   }}>
            {part.provideToText(<>
                {tab.icon !== undefined && <PartView part="icon">{tab.icon}</PartView>}
                <PartText part="text">{tab.label}</PartText>
                {tab.closable && <CloseButton onPress={p.onClose}/>}
            </>)}
        </Pressable>
    );
});

/** The close button of a tab, a touch target of its own inside the tab. */
const CloseButton = reactive(function CloseButton(p: { onPress(): void }) {
    const [pressed, pressEvents] = usePressed();
    const close = usePart('close', getStates({ pressed }));
    return (
        <Pressable {...pressEvents} role="button" aria-label={t('Close')} aria-hidden style={close.view}
                   focusable={false} onPress={claimTap(p.onPress)}>
            <Text style={close.font}>×</Text>
        </Pressable>
    );
});
