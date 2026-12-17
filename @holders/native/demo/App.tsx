import { Unit } from '@holders/core';
import {
    c, e, installHead, m, MessageBox, showYesNoQuestion, useHeldState, type MenuItem, type MessageBoxFn, type TabInfo,
} from '@holders/core/react';
import { nativeHead } from '@holders/native';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StatusBar, View } from 'react-native';

import { Benchmark } from './Benchmark';

installHead(nativeHead);

const liters = new Unit('L', 1000, { decimals: 1 });
const countries = ['Argentina', 'Australia', 'Austria', 'Belgium', 'Brazil', 'Canada', 'Chile', 'China',
                   'Denmark', 'Egypt', 'Finland', 'France', 'Germany', 'Greece', 'India', 'Ireland', 'Italy', 'Japan',
                   'Kenya', 'Mexico', 'Norway', 'Peru', 'Spain', 'Sweden', 'United Kingdom', 'United States'];

/** A form of the widgets that the React Native head has so far, and a benchmark of its styling. */
export default function App() {
    const name = useHeldState('Tank 7'), volume = useHeldState(1.5), heated = useHeldState(false);
    const alarms = useHeldState(true), fluid = useHeldState('oil'), country = useHeldState('Canada');
    const notes = useHeldState('');
    const shape = useHeldState('box'), size = useHeldState('M'), days = useHeldState<string[]>(['Mon']);
    const alarmLevels = useHeldState<string[]>(['High']);
    // The app draws behind the system bars (edge to edge), so it must keep its fields clear of the
    // soft keyboard itself
    const level = useHeldState(40);
    return (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: (StatusBar.currentHeight ?? 40) + 16 }}
                    keyboardShouldPersistTaps="handled">
            <c.FlexCol gap={12}>
                <m.Span style={{ fontSize: 22, fontWeight: 700 }}>holders on React Native</m.Span>
                <e.TextBox label="Name" value={name}/>
                <e.NumberBox label="Volume" value={volume} unit={liters} step={0.1} min={0}/>
                <e.CheckBox label="Heated" value={heated}/>
                <e.Switch label="Alarms" value={alarms} labelAfter/>
                <e.Select label="Fluid" value={fluid} options={['oil', 'water', 'brine']}/>
                <e.Select label="Country" value={country} options={countries}/>
                <e.TextBox label="Notes" value={notes} placeholder="Anything to report?"
                           tooltip="Notes for the next operator"/>
                <e.RadioGroup label="Shape" value={shape} options={['box', 'sphere', 'cylinder']}/>
                <e.SegmentedControl label="Size" value={size} options={['S', 'M', 'L']}/>
                <e.ToggleButtons label="Days" value={days} options={['Mon', 'Tue', 'Wed', 'Thu', 'Fri']}/>
                <e.CheckBoxGroup label="Alarm levels" value={alarmLevels} options={['High', 'Low', 'Leak']}/>
                <c.ButtonBar><m.Button>Cut</m.Button><m.Button>Copy</m.Button><m.Button>Paste</m.Button></c.ButtonBar>
                <c.GroupBox title="Pump">
                    <e.TextBox label="Model" value={name}/>
                    <m.Separator/>
                    <c.Expander title="Advanced">
                        <e.NumberBox label="Rate" value={volume} unit={liters} step={0.1}/>
                    </c.Expander>
                </c.GroupBox>
                <OverlaysDemo/>
                <ListsSection/>
                <m.Span style={{ fontSize: 18, fontWeight: 700 }}>Layout</m.Span>
                <e.Slider label="Level" value={level} step={5} unit="%"/>
                <c.FlexCol style={{ height: 240 }}>
                    <c.SplitPane left={{ size: 200, minSize: 80 }}>
                        <c.Scroller adornments={[{ at: 'bottom-right', content: <m.HScrollBar/> },
                                                 { at: 'right-bottom', content: <m.VScrollBar/> }]}>
                            <Grid/>
                        </c.Scroller>
                        <c.SplitPane top={{ size: 100 }} bottom={{ size: 160 }}>
                            <m.Span>Top pane</m.Span>
                            <m.Span>Bottom pane: touch it to bring it to the top</m.Span>
                        </c.SplitPane>
                    </c.SplitPane>
                </c.FlexCol>
                <Benchmark/>
            </c.FlexCol>
        </ScrollView>
        </KeyboardAvoidingView>
    );
}

const allTabs: TabInfo[] = ['Pump', 'Valve', 'Sensor', 'Alarms', 'History', 'Settings'].map((label, i) => ({
    id: label.toLowerCase(), label, closable: i > 0,
    content: <m.Span>The {label.toLowerCase()} page. Swipe the tabs sideways to see them all.</m.Span>,
}));

/** Menus, modals and tabs. */
function OverlaysDemo() {
    const showMessage = useRef<MessageBoxFn>(undefined);
    const modalOpen = useHeldState(false), wrap = useHeldState(false), newName = useHeldState('Tank 8');
    const [log, setLog] = useState('Choose a command');
    const [tabs, setTabs] = useState(allTabs);
    const selectedTab = useHeldState('pump');
    const items: MenuItem[] = [
        { label: 'Copy', shortcut: 'Ctrl+C', run: () => setLog('Copied') },
        { label: 'Paste', shortcut: 'Ctrl+V', disabled: true },
        '-',
        { label: 'Word wrap', checked: wrap },
        { label: 'Export', submenu: [{ label: 'CSV', run: () => setLog('Exported CSV') },
                                     { label: 'JSON', run: () => setLog('Exported JSON') }] },
    ];
    return (
        <c.FlexCol gap={12}>
            <m.Span style={{ fontSize: 18, fontWeight: 700 }}>Menus, modals and tabs</m.Span>
            <c.FlexRow style={{ flexWrap: 'wrap' }}>
                <m.MenuButton items={items}>Actions</m.MenuButton>
                <m.Button onClick={() => modalOpen.set(true)}>Rename</m.Button>
                <m.Button onClick={async () => {
                    const answer = await showYesNoQuestion(showMessage, 'Drain the tank?', 'Draining takes an hour.');
                    setLog(`Answer: ${answer ?? '(dismissed)'}`);
                }}>Ask</m.Button>
            </c.FlexRow>
            <m.ContextMenu items={items}>
                <m.Span style={{ padding: 16, border: '1px dashed #afb8c1', borderRadius: 6 }}>
                    Press and hold here for a context menu
                </m.Span>
            </m.ContextMenu>
            <m.Span>{log}</m.Span>
            <c.Tabs tabs={tabs} selected={selectedTab} onClose={id => {
                const rest = tabs.filter(tab => tab.id !== id);
                setTabs(rest);
                if (selectedTab.get() === id && rest.length)
                    selectedTab.set(rest[0].id);
            }}/>
            <c.Modal open={modalOpen} title="Rename the tank" buttons={[
                { label: 'OK', primary: true, onClick: () => setLog(`Renamed to ${newName.get()}`) },
                { label: 'Cancel' },
            ]}>
                <e.TextBox label="New name" labelPlacement="top" value={newName} autoFocus/>
            </c.Modal>
            <MessageBox show={showMessage}/>
        </c.FlexCol>
    );
}

const wells = Array.from({ length: 1000 }, (_, i) => `Well ${i + 1}`);

/** A ListBox of each kind, a long (virtualized) one, a ComboBox, and a Select of many options. */
function ListsSection() {
    const fluid = useHeldState('water'), fluids = useHeldState<readonly string[]>(['oil']);
    const well = useHeldState('Well 500'), city = useHeldState(''), otherWell = useHeldState('Well 7');
    return (
        <c.FlexCol gap={12}>
            <m.Span style={{ fontSize: 18, fontWeight: 700 }}>Lists and combo boxes</m.Span>
            <e.ListBox label="Fluid" labelPlacement="top" value={fluid} options={['oil', 'water', 'brine', 'mud']}/>
            <e.ListBox label="Fluids" labelPlacement="top" multiple value={fluids}
                       options={['oil', 'water', 'brine', 'mud', 'gas']}/>
            <e.ListBox label="Well" labelPlacement="top" value={well} options={wells}/>
            <e.ComboBox label="City" value={city} placeholder="Type a city"
                        options={['Calgary', 'Edmonton', 'Red Deer', 'Lethbridge', 'Medicine Hat']}/>
            <e.Select label="Other well" value={otherWell} options={wells} noneLabel="(none)"/>
        </c.FlexCol>
    );
}

/** Numbered cells in rows too wide and too many for the Scroller that shows them. */
function Grid() {
    const rows = Array.from({ length: 12 }, (_, row) => row);
    const columns = Array.from({ length: 8 }, (_, column) => column);
    return rows.map(row =>
        <View key={row} style={{ flexDirection: 'row' }}>
            {columns.map(column =>
                <View key={column} style={{ width: 64, height: 40, alignItems: 'center', justifyContent: 'center',
                                            backgroundColor: (row + column) % 2 ? '#dbe7f5' : '#f4f8fc' }}>
                    <m.Span>{row * columns.length + column + 1}</m.Span>
                </View>)}
        </View>);
}
