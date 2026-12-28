import { ctrlOrCmdName } from '@loyc/hydral';
import { c, e, m, reactive } from '@loyc/hydral/react';

import { demo, held } from './demoModel.js';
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
    const { lists } = held;
    return (
        <c.FlexCol gap={12}>
            <m.Heading level={2}>Lists, searchable selects and combo boxes</m.Heading>
            <c.FlexCol gap={10} style={{ maxWidth: 560 }}>
                <e.ListBox label="Well (10,000)" value={lists.well} list={wells}/>
                <e.ListBox label="Wells to compare" selection={lists.chosenWells} list={wells}
                           tooltip={`Shift+click chooses a range; ${ctrlOrCmdName}+click adds or removes one`}/>
                <e.Select label="Pump type" value={lists.pump} list={pumps} noneLabel="(None)"
                          tooltip="More than 20 options, so it has a search box"/>
                <e.ComboBox label="Nearest city" value={lists.city} list={cities} placeholder="Type or choose a city"/>
                <e.ToggleButtons label="Pump days" value={lists.pumpDays} list={days}/>
                <e.CheckBoxGroup label="Alarms" value={lists.alarms} list={['High level', 'Low level', 'Leak']}/>
            </c.FlexCol>
            <ModelView model={demo.lists}/>
        </c.FlexCol>
    );
});
