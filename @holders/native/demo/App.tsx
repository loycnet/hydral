import { Unit } from '@holders/core';
import { c, e, installHead, m, useHeldState } from '@holders/core/react';
import { nativeHead } from '@holders/native';
import { ScrollView, StatusBar } from 'react-native';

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
    return (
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
                <Benchmark/>
            </c.FlexCol>
        </ScrollView>
    );
}
