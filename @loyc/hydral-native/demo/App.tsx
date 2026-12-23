// Plain widgets, which register themselves in the registries when imported
import '@loyc/hydral/react/dateBox';
import '@loyc/hydral/react/timeBox';
import '@loyc/hydral/react/dateTimeBox';
import '@loyc/hydral/react/colorSelect';

import { colorBlindPresets, Unit } from '@loyc/hydral';
import {
    c, e, initUi, isSameColor, LabelPlacementContext, m, MessageBoxProvider, ReadOnlyContext, s, showYesNoQuestion,
    useHeldState, useMessageBox, type Codec, type LabelPlacement, type MenuItem, type TabInfo,
} from '@loyc/hydral/react';
import { replaceElementCreation } from '@loyc/hydral/jsx';
import { nativeHead } from '@loyc/hydral-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StatusBar, View } from 'react-native';

import { Benchmark } from './Benchmark';
import { HtmlLikeSection } from './HtmlLike';

// globallyReplaceElementCreation lets libraries' HTML-like elements render (see HtmlLike.tsx)
initUi({ heads: nativeHead, globallyReplaceElementCreation: replaceElementCreation });

const liters = new Unit('L', 1000, { decimals: 1 });
/** Keeps colors as numbers (0xTTRRGGBB), even after the holder held undefined */
const numberColors: Codec<number | undefined, number> = { decode: color => color, encode: color => color };
const countries = ['Argentina', 'Australia', 'Austria', 'Belgium', 'Brazil', 'Canada', 'Chile', 'China',
                   'Denmark', 'Egypt', 'Finland', 'France', 'Germany', 'Greece', 'India', 'Ireland', 'Italy', 'Japan',
                   'Kenya', 'Mexico', 'Norway', 'Peru', 'Spain', 'Sweden', 'United Kingdom', 'United States'];

/** A form of the widgets that the React Native head has so far, and a benchmark of its styling. */
export default function App() {
    const name = useHeldState('Tank 7'), volume = useHeldState(1.5), heated = useHeldState(false);
    const alarms = useHeldState(true), fluid = useHeldState('oil'), country = useHeldState('Canada');
    const notes = useHeldState(''), accessCode = useHeldState('hunter2');
    const inspected = useHeldState('2026-11-30'), shiftStart = useHeldState(7.5 * 3_600_000);
    const lastFilled = useHeldState(new Date(2026, 11, 21, 14, 30));
    const mapColor = useHeldState<number | undefined>(undefined), recentColors = useHeldState<number[]>([]);
    const shape = useHeldState('box'), size = useHeldState('M'), days = useHeldState<string[]>(['Mon']);
    const alarmLevels = useHeldState<string[]>(['High']);
    const placement = useHeldState<LabelPlacement>('left'), readOnly = useHeldState(false);
    const inlets = useHeldState(2);
    // The app draws behind the system bars (edge to edge), so it must keep its fields clear of the
    // soft keyboard itself
    const level = useHeldState(40);
    return (
        <MessageBoxProvider>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: (StatusBar.currentHeight ?? 40) + 16 }}
                    keyboardShouldPersistTaps="handled">
            {/* --h-background is the color of the window behind the widgets, from the Android theme */}
            <c.FlexCol gap={12} style={{ '--h-background': '#fafafa' }}>
                <m.Span style={{ fontSize: 22, fontWeight: 700 }}>Hydral on React Native</m.Span>
                <e.SegmentedControl label="Labels" labelPlacement="top" value={placement}
                                    options={['left', 'top', 'border', 'none'] as const}/>
                <e.Switch label="Read-only" labelAfter value={readOnly}/>
                <LabelPlacementContext.Provider value={placement.get()}>
                <ReadOnlyContext.Provider value={readOnly.get()}>
                <e.TextBox label="Name" value={name}/>
                <e.TextBox label="Access code" value={accessCode} isPassword/>
                <e.NumberBox label="Volume" value={volume} unit={liters} step={0.1} min={0}/>
                <e.Stepper label="Inlets" value={inlets} min={0} max={8}/>
                <e.CheckBox label="Heated" value={heated}/>
                <e.DateBox label="Inspected" value={inspected}/>
                <e.TimeBox label="Shift starts" value={shiftStart}/>
                <e.DateTimeBox label="Last filled" value={lastFilled}/>
                {/* A number holder, with a codec, since a blank holder would otherwise get strings */}
                <e.ColorSelect label="Map color" value={mapColor} noneLabel="Default color" noneColor={0x0080ff}
                               codec={numberColors} presets={[colorBlindPresets, recentColors.get()]}
                               preview={(color, isBeingSet) => {
                                   if (isBeingSet && color !== undefined) {
                                       recentColors.set([color, ...recentColors.get()
                                           .filter(old => !isSameColor(old, color))].slice(0, 6));
                                   }
                               }}/>
                <e.Switch label="Alarms" value={alarms}/>
                <e.Select label="Fluid" value={fluid} options={['oil', 'water', 'brine']}/>
                <e.Select label="Country" value={country} options={countries}/>
                <e.TextBox label="Notes" value={notes} placeholder="Anything to report?"
                           tooltip="Notes for the next operator"/>
                <e.RadioGroup label="Shape" value={shape} options={['box', 'sphere', 'cylinder']}/>
                <e.SegmentedControl label="Size" value={size} options={['S', 'M', 'L']}/>
                <e.ToggleButtons label="Days" value={days} options={['Mon', 'Tue', 'Wed', 'Thu', 'Fri']}/>
                <e.CheckBoxGroup label="Alarm levels" value={alarmLevels} options={['High', 'Low', 'Leak']}/>
                </ReadOnlyContext.Provider>
                </LabelPlacementContext.Provider>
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
                <HtmlLikeSection/>
                <TableSection/>
                <m.Span style={{ fontSize: 18, fontWeight: 700 }}>Layout</m.Span>
                <e.Slider label="Level" value={level} step={5} unit="%"/>
                <m.ProgressBar value={level.get()} max={100} aria-label="Level gauge"/>
                <LevelGauge level={level.get()} setLevel={value => level.set(value)}/>
                <c.FlexRow>
                    {/* React Native needs the size of a picture that it downloads */}
                    <m.Image src="https://reactnative.dev/img/tiny_logo.png" alt="React Native's logo" fit="contain"
                             style={{ width: 40, height: 40 }}/>
                    <c.Div style={{ flexShrink: 1 }}>
                        Pictures come from URLs, and <m.Link href="https://reactnative.dev/">links</m.Link> open
                        them in the browser.
                    </c.Div>
                </c.FlexRow>
                <c.FlexCol style={{ height: 240 }}>
                    <c.SplitPane left={{ size: 200, minSize: 80 }}>
                        <c.Scroller scrollBars="stumpy">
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
        </MessageBoxProvider>
    );
}

const tanks = [
    { name: 'Tank 7', level: '81%', notes: 'Inlet valve sticks; check it before the next fill' },
    { name: 'Tank 12', level: '9%', notes: 'Empty' },
    { name: 'Overflow basin', level: '45%', notes: 'Cleaned on Monday' },
];

/** A table made of c.Grid: the auto columns fit their content, and the 1fr column takes the rest
 *  and wraps. Rows style their cells with '& > *'. */
function TableSection() {
    const row = { borderBottom: '1px solid #ccd5e0', '& > *': { padding: 6 } };
    return (
        <c.FlexCol gap={6}>
            <m.Span style={{ fontSize: 18, fontWeight: 700 }}>Table</m.Span>
            <c.Grid columns="auto auto 1fr" style={{ border: '1px solid #99a5b5' }}>
                <c.GridRow style={{ ...row, backgroundColor: '#dde6f0', '& > *': { padding: 6, fontWeight: 700 } }}>
                    <m.Span>Tank</m.Span><m.Span>Level</m.Span><m.Span>Notes</m.Span>
                </c.GridRow>
                {tanks.map(tank =>
                    <c.GridRow key={tank.name} style={row}>
                        <m.Span>{tank.name}</m.Span><m.Span>{tank.level}</m.Span><m.Span>{tank.notes}</m.Span>
                    </c.GridRow>)}
                <c.GridRow style={{ '& > *': { padding: 6 } }}>
                    <m.Span style={{ gridColumn: 'span 3', fontStyle: 'italic' }}>
                        3 tanks, in a cell that spans 3 columns
                    </m.Span>
                </c.GridRow>
            </c.Grid>
        </c.FlexCol>
    );
}

/** Tap a segment to set the same level as the slider. */
function LevelGauge({ level, setLevel }: { level: number; setLevel(value: number): void }) {
    return (
        <m.Svg width="100%" height={48} viewBox="0 0 300 48" aria-label="Tank level">
            <s.Defs>
                <s.LinearGradient id="water" x2="0%" y2="100%">
                    <s.Stop offset="0%" stopColor="#38bdf8"/>
                    <s.Stop offset="100%" stopColor="#0369a1"/>
                </s.LinearGradient>
            </s.Defs>
            {Array.from({ length: 5 }, (_, i) =>
                <s.G key={i} transform={`translate(${i * 60} 2)`} onClick={() => setLevel((i + 1) * 20)}>
                    <s.Rect width={56} height={44} rx={6} fill="#e2e8f0"/>
                    <s.Rect width={Math.max(0, Math.min(1, level / 20 - i)) * 56} height={44} rx={6}
                              fill="url(#water)"/>
                </s.G>)}
        </m.Svg>
    );
}

const allTabs: TabInfo[] = ['Pump', 'Valve', 'Sensor', 'Alarms', 'History', 'Settings'].map((label, i) => ({
    id: label.toLowerCase(), label, closable: i > 0,
    content: <m.Span>The {label.toLowerCase()} page. Swipe the tabs sideways to see them all.</m.Span>,
}));

/** Menus, modals and tabs. */
function OverlaysDemo() {
    const showMessage = useMessageBox();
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
        </c.FlexCol>
    );
}

const wells = Array.from({ length: 1000 }, (_, i) => `Well ${i + 1}`);

/** A ListBox of each kind, a long (virtualized) one, a ComboBox, and a Select of many options. */
function ListsSection() {
    const fluid = useHeldState('water'), fluids = useHeldState<readonly string[]>(['oil']);
    const well = useHeldState('Well 500'), city = useHeldState(''), otherWell = useHeldState<string | undefined>('Well 7');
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
