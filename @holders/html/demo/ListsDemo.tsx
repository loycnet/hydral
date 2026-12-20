import { c, e, m, reactive, useHeldState } from '@holders/core/react';
import { ModelView } from './ModelView.js';

const wells = Array.from({ length: 10000 }, (_, i) => `Well ${String(i + 1).padStart(5, '0')}`);
const pumps = ['Centrifugal', 'Diaphragm', 'Gear', 'Jet', 'Lobe', 'Peristaltic', 'Piston', 'Plunger',
               'Progressive cavity', 'Rotary vane', 'Screw', 'Submersible', 'Turbine', 'Axial flow', 'Mixed flow',
               'Regenerative', 'Hand', 'Chain', 'Rope', 'Bellows', 'Flexible impeller', 'Hydraulic ram'];
const cities = ['Calgary', 'Edmonton', 'Red Deer', 'Lethbridge', 'Medicine Hat', 'Grande Prairie', 'Fort McMurray',
                'Lloydminster', 'Brooks', 'Camrose'];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Shows the list widgets of a head: a virtualized ListBox, a searchable Select, a
 *  ComboBox, ToggleButtons and a CheckBoxGroup. */
export const ListsDemo = reactive(function ListsDemo() {
    const well = useHeldState('Well 00042');
    const chosenWells = useHeldState<string[]>(['Well 00002', 'Well 00003']);
    const pump = useHeldState<string | undefined>('Gear');
    const shortPump = useHeldState('Jet');
    const city = useHeldState('Red Deer');
    const pumpDays = useHeldState(['Mon', 'Wed', 'Fri']);
    const alarms = useHeldState<string[]>(['High level']);
    const chosen = {
        well: well.get(), chosenWells: chosenWells.get(), pump: pump.get(), shortPump: shortPump.get(),
        city: city.get(), pumpDays: pumpDays.get(), alarms: alarms.get(),
    };
    return (
        <c.FlexCol gap={12}>
            <m.Heading level={2}>Lists, searchable selects and combo boxes</m.Heading>
            <c.FlexCol gap={10} style={{ maxWidth: 560 }}>
                <e.ListBox label="Well (10,000)" value={well} options={wells}/>
                <e.ListBox multiple label="Wells to compare" value={chosenWells} options={wells}
                           tooltip="Shift+click chooses a range; Ctrl+click (⌘ on a Mac) adds or removes one"/>
                <e.Select label="Pump type" value={pump} options={pumps} noneLabel="(None)"
                          tooltip="More than 20 options, so it has a search box"/>
                <e.Select label="Short list" value={shortPump} options={pumps.slice(0, 5)} htmlNative={false}/>
                <e.ComboBox label="Nearest city" value={city} options={cities} placeholder="Type or choose a city"/>
                <e.ToggleButtons label="Pump days" value={pumpDays} options={days}/>
                <e.CheckBoxGroup label="Alarms" value={alarms} options={['High level', 'Low level', 'Leak']}/>
            </c.FlexCol>
            <ModelView model={chosen}/>
        </c.FlexCol>
    );
});
