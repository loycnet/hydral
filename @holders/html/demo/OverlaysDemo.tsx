import {
    c, e, m, reactive, showQuestion, showYesNoCancelQuestion, useHeldState, useMessageBox, type Measurable,
    type MenuItem, type TabInfo,
} from '@holders/core/react';
import { useRef } from 'react';

/** Shows the popups, menus, dialogs, message boxes, tabs and button bars of a head. */
export const OverlaysDemo = reactive(function OverlaysDemo() {
    const showMsg = useMessageBox();
    const lastAction = useHeldState('none yet');
    const wordWrap = useHeldState(true);
    const isRenaming = useHeldState(false);
    const newName = useHeldState('Tank 7');
    const isPopupOpen = useHeldState(false);
    const popupButton = useRef<Measurable>(null);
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
            <m.Heading level={2}>Popups, menus, dialogs and tabs</m.Heading>
            <c.FlexRow gap={8} style={{ flexWrap: 'wrap' }}>
                <c.ButtonBar>
                    <m.Button onClick={say('Undo')}>Undo</m.Button>
                    <m.Button onClick={say('Redo')}>Redo</m.Button>
                    <m.MenuButton items={menuItems}>Tank</m.MenuButton>
                </c.ButtonBar>
                <m.Button onClick={() => isRenaming.set(true)}>Rename…</m.Button>
                <m.Button onClick={e => {
                    // The popup appears under the button, which measures itself in every head
                    popupButton.current = isMeasurable(e.currentTarget) ? e.currentTarget : null;
                    isPopupOpen.set(!isPopupOpen.get());
                }}>
                    Popup
                </m.Button>
                <m.Button onClick={() => showMsg('Saved (not really)', 1500)}>Message</m.Button>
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
            <c.Div>Last action: {lastAction.get()}</c.Div>
            <e.Switch label="Vertical tabs" labelAfter value={verticalTabs}/>
            <c.Tabs tabs={tabs.get()} selected={selectedTab} vertical={verticalTabs.get()} keepMounted
                    style={{ height: 220, border: '1px solid var(--h-line, #afb8c1)', borderRadius: 4 }}
                    onClose={closeTab}/>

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

const PumpSettingsTab = reactive(function PumpSettingsTab() {
    const tag = useHeldState('P-7A');
    const impeller = useHeldState('Closed');
    const flow = useHeldState(18.5);
    const head = useHeldState(42);
    const rpm = useHeldState(1750);
    const seal = useHeldState('Mechanical');
    const standby = useHeldState(true);
    const notes = useHeldState('Scroll inside this tab panel to verify clipping.');
    return (
        <c.FlexCol gap={8} style={{ maxWidth: 460 }}>
            <m.Span>Arrow keys, Home and End move between tabs. This form is taller than the tab box so it scrolls:</m.Span>
            <c.GroupBox title="Pump P-7A">
                <e.TextBox label="Tag" value={tag}
                           tooltip="Equipment identifier shown on P&ID drawings and SCADA alarms"/>
                <e.Select label="Impeller" value={impeller} options={['Closed', 'Semi-open', 'Open']}
                          tooltip="Closed impellers maximize efficiency for clean liquids; open handles solids"/>
                <e.NumberBox label="Flow" value={flow} unit="m³/h" step={0.5}
                             tooltip="Target volumetric flow rate at the discharge flange"/>
                <e.NumberBox label="Head" value={head} unit="m" step={1}
                             tooltip="Total dynamic head required across suction and discharge"/>
                <e.NumberBox label="Speed" value={rpm} unit="RPM" step={50}
                             tooltip="VFD drive speed; avoid running below 900 RPM for extended periods"/>
                <e.Select label="Seal type" value={seal} options={['Mechanical', 'Packed', 'Magnetic']}
                          tooltip="Magnetic drive eliminates shaft-seal leakage for hazardous fluids"/>
                <e.Switch label="Auto standby" labelAfter value={standby}
                          tooltip="Starts the backup pump automatically if discharge pressure drops"/>
                <e.TextArea label="Maintenance" value={notes}
                            tooltip="Field notes attached to the next scheduled inspection work order"/>
            </c.GroupBox>
        </c.FlexCol>
    );
});

const initialTabs: TabInfo[] = [
    { id: 'pumps', label: 'Pumps', content: <PumpSettingsTab/> },
    { id: 'notes', label: 'Notes', content: <NotesTab/> },
    { id: 'log', label: 'Log', icon: '≡', closable: true, content: 'Close this tab with its × or the Delete key.' },
    { id: 'alarms', label: 'Alarms', closable: true, content: 'No alarms.' },
];

function NotesTab() {
    const notes = useHeldState('');
    return <e.TextArea label="Notes" labelPlacement="none" value={notes}
                       placeholder="Type here and switch tabs: with keepMounted, the text stays"/>;
}

/** Whether an event's target measures itself (as HTML elements and the other heads' nodes do). */
function isMeasurable(target: object): target is Measurable {
    return 'getBoundingClientRect' in target;
}
