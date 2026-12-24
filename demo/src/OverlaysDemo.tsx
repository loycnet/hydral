import {
    c, e, m, reactive, showQuestion, showYesNoCancelQuestion, useMessageBox, type Measurable,
    type MenuItem, type TabInfo,
} from '@loyc/hydral/react';
import { useRef } from 'react';

import { held } from './demoModel.js';

/** Shows the popups, menus, dialogs, message boxes, tabs and button bars of a head. */
export const OverlaysDemo = reactive(function OverlaysDemo() {
    const showMsg = useMessageBox();
    const { lastAction, wordWrap, isRenaming, newName, isPopupOpen, openTabs, selectedTab,
            verticalTabs } = held.overlays;
    const popupButton = useRef<Measurable>(null);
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
                <c.FlexRow style={{ justifyContent: 'center', padding: 20,
                                    border: '1px dashed var(--h-line, #afb8c1)' }}>
                    Right-click here (or hold a finger here, or press the context menu key) for a menu
                </c.FlexRow>
            </m.ContextMenu>
            <c.Div>Last action: {lastAction.get()}</c.Div>
            <e.Switch label="Vertical tabs" labelAfter value={verticalTabs}/>
            <c.Tabs tabs={allTabs.filter(tab => openTabs.get().includes(tab.id))} selected={selectedTab}
                    vertical={verticalTabs.get()} keepMounted
                    style={{ height: 220, border: '1px solid var(--h-line, #afb8c1)', borderRadius: 4 }}
                    onClose={id => openTabs.set(openTabs.get().filter(open => open !== id))}/>

            <c.Popup open={isPopupOpen} anchor={popupButton}>
                <c.FlexCol gap={6} style={{ padding: 6, maxWidth: 260 }}>
                    A popup can hold anything. Escape or a click outside closes it.
                    <e.Slider label="Fill" labelPlacement="top" value={held.tank.fillPercent} min={0} max={100}/>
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
});

const PumpSettingsTab = reactive(function PumpSettingsTab() {
    const { pump } = held;
    return (
        <c.FlexCol gap={8} style={{ maxWidth: 460 }}>
            <m.Span>
                Arrow keys, Home and End move between tabs. This form is taller than the tab box so it scrolls:
            </m.Span>
            <c.GroupBox title="Pump P-7A">
                <e.TextBox label="Tag" value={pump.tag}
                           tooltip="Equipment identifier shown on P&ID drawings and SCADA alarms"/>
                <e.Select label="Impeller" value={pump.impeller} list={['Closed', 'Semi-open', 'Open']}
                          tooltip="Closed impellers maximize efficiency for clean liquids; open handles solids"/>
                <e.NumberBox label="Flow" value={pump.flow} unit="m³/h" step={0.5}
                             tooltip="Target volumetric flow rate at the discharge flange"/>
                <e.NumberBox label="Head" value={pump.head} unit="m" step={1}
                             tooltip="Total dynamic head required across suction and discharge"/>
                <e.NumberBox label="Speed" value={pump.speed} unit="RPM" step={50}
                             tooltip="VFD drive speed; avoid running below 900 RPM for extended periods"/>
                <e.Select label="Seal type" value={pump.seal} list={['Mechanical', 'Packed', 'Magnetic']}
                          tooltip="Magnetic drive eliminates shaft-seal leakage for hazardous fluids"/>
                <e.Switch label="Auto standby" labelAfter value={pump.standby}
                          tooltip="Starts the backup pump automatically if discharge pressure drops"/>
                <e.TextArea label="Maintenance" value={pump.maintenance}
                            tooltip="Field notes attached to the next scheduled inspection work order"/>
            </c.GroupBox>
        </c.FlexCol>
    );
});

const allTabs: TabInfo[] = [
    { id: 'pumps', label: 'Pumps', content: <PumpSettingsTab/> },
    { id: 'notes', label: 'Notes', content: <NotesTab/> },
    { id: 'log', label: 'Log', icon: '≡', closable: true, content: 'Close this tab with its × or the Delete key.' },
    { id: 'alarms', label: 'Alarms', closable: true, content: 'No alarms.' },
];

// A component, since `e.TextArea` does not exist until `initUi` has run
function NotesTab() {
    return <e.TextArea label="Notes" labelPlacement="none" value={held.overlays.notes}
                       placeholder="Type here and switch tabs"/>;
}

/** Whether an event's target measures itself (as HTML elements and the other heads' nodes do). */
function isMeasurable(target: object): target is Measurable {
    return 'getBoundingClientRect' in target;
}
