import {
    c, e, m, MessageBox, reactive, showQuestion, showYesNoCancelQuestion, useHeldState, type MenuItem,
    type MessageBoxFn, type TabInfo,
} from '@holders/core/react';
import { useRef } from 'react';

/** Shows the popups, menus, dialogs, message boxes, tabs and button bars of the HTML head. */
export const OverlaysDemo = reactive(function OverlaysDemo() {
    const showMsg = useRef<MessageBoxFn>(undefined);
    const lastAction = useHeldState('none yet');
    const wordWrap = useHeldState(true);
    const isRenaming = useHeldState(false);
    const newName = useHeldState('Tank 7');
    const isPopupOpen = useHeldState(false);
    const popupButton = useRef<HTMLButtonElement>(null);
    const fillPercent = useHeldState(40);
    const tabs = useHeldState<TabInfo[]>(initialTabs);
    const selectedTab = useHeldState('pumps');
    const verticalTabs = useHeldState(false);
    const say = (action: string) => () => lastAction.set(action);
    const menuItems: MenuItem[] = [
        { label: 'New tank', icon: '+', shortcut: 'Ctrl+N', run: say('New tank') },
        { label: 'Duplicate', shortcut: 'Ctrl+D', run: say('Duplicate') },
        '-',
        { label: 'Word wrap', checked: wordWrap, run: () => lastAction.set(`Word wrap: ${wordWrap.get()}`) },
        { label: 'Export', submenu: [
            { label: 'As CSV', run: say('Export as CSV') },
            { label: 'As JSON', run: say('Export as JSON') },
            { label: 'As PDF', disabled: true },
        ] },
        '-',
        { label: 'Rename…', run: () => isRenaming.set(true) },
        { label: 'Delete…', run: () => askAbout('Delete', showYesNoCancelQuestion(showMsg, 'Delete Tank 7?',
                                                                                    'This cannot be undone.', 'no')) },
    ];
    return (
        <c.FlexCol gap={12}>
            <h2>Popups, menus, dialogs and tabs</h2>
            <c.FlexRow gap={8} style={{ flexWrap: 'wrap' }}>
                <c.ButtonBar>
                    <m.Button onClick={say('Undo')}>Undo</m.Button>
                    <m.Button onClick={say('Redo')}>Redo</m.Button>
                    <m.MenuButton items={menuItems}>Tank</m.MenuButton>
                </c.ButtonBar>
                <m.Button onClick={() => isRenaming.set(true)}>Rename…</m.Button>
                <m.Button htmlButton={{ ref: popupButton }} onClick={() => isPopupOpen.set(!isPopupOpen.get())}>
                    Popup
                </m.Button>
                <m.Button onClick={() => showMsg.current?.('Saved (not really)', 1500)}>Message</m.Button>
                <m.Button onClick={() => askAbout('Solve', showQuestion(showMsg, 'A solve is in progress',
                    'Start a new one, or wait for this one?',
                    [{ label: 'Start over', value: 'restart' }, { label: 'Wait', value: 'wait' }], 1))}>
                    Question
                </m.Button>
            </c.FlexRow>
            <m.ContextMenu items={menuItems}>
                <c.FlexRow style={{ justifyContent: 'center', padding: 20, border: '1px dashed #afb8c1' }}>
                    Right-click here (or press the context menu key) for a context menu
                </c.FlexRow>
            </m.ContextMenu>
            <div>Last action: {lastAction.get()}</div>
            <e.Switch label="Vertical tabs" labelPlacement="top" value={verticalTabs}/>
            <c.Tabs tabs={tabs.get()} selected={selectedTab} vertical={verticalTabs.get()} keepMounted
                    style={{ minHeight: 140 }} onClose={closeTab}/>

            <c.Popup open={isPopupOpen} anchor={popupButton}>
                <c.FlexCol gap={6} style={{ padding: 6, maxWidth: 260 }}>
                    A popup can hold anything. Escape or a click outside closes it.
                    <e.Slider label="Fill" labelPlacement="top" value={fillPercent} min={0} max={100}/>
                </c.FlexCol>
            </c.Popup>
            <c.Modal open={isRenaming} title="Rename the tank" buttons={[
                { label: 'Rename', primary: true, onClick: () => lastAction.set(`Renamed to ${newName.get()}`) },
                { label: 'Cancel' },
            ]}>
                <e.TextBox label="New name" labelPlacement="top" value={newName} autoFocus/>
            </c.Modal>
            <MessageBox show={showMsg}/>
        </c.FlexCol>
    );

    async function askAbout(what: string, question: Promise<string | number | undefined>) {
        lastAction.set(`${what}: ${await question ?? 'dismissed'}`);
    }

    function closeTab(id: string) {
        const index = tabs.get().findIndex(tab => tab.id === id);
        const remaining = tabs.get().filter(tab => tab.id !== id);
        tabs.set(remaining);
        if (selectedTab.get() === id && remaining.length)
            selectedTab.set(remaining[Math.min(index, remaining.length - 1)].id);
    }
});

const initialTabs: TabInfo[] = [
    { id: 'pumps', label: 'Pumps', content: 'Arrow keys, Home and End move between tabs.' },
    { id: 'notes', label: 'Notes',
      content: <textarea rows={3} style={{ width: '100%', font: 'inherit' }}
                         placeholder="Type here and switch tabs: with keepMounted, the text stays"/> },
    { id: 'log', label: 'Log', icon: '≡', closable: true, content: 'Close this tab with its × or the Delete key.' },
    { id: 'alarms', label: 'Alarms', closable: true, content: 'No alarms.' },
];
