// Plain widgets, which register themselves in the registries when imported
import '@loyc/hydral/react/dateBox';
import '@loyc/hydral/react/timeBox';
import '@loyc/hydral/react/dateTimeBox';
import '@loyc/hydral/react/colorSelect';

import { ColorBlindPresets } from '@loyc/hydral';
import { c, e, m, reactive, useMessageBox } from '@loyc/hydral/react';
import { isSameColor } from '@loyc/hydral/impl';

import { celsius, cubicFeet, cubicMeters, demo, held, liters, revertTank } from './demoModel.js';

/** A form that edits a tank with one editor of nearly every kind. A theme can lay it out by its class. */
export const TankForm = reactive(function TankForm() {
    const { tank: t, recentColors } = held;
    const showMsg = useMessageBox();
    return (
        <c.FlexCol gap={10} className="tank-form" style={{ maxWidth: 560 }}>
            <e.TextBox label="Name" value={t.name} tooltip="Shown on the site map"/>
            <e.TextBox label="Access code" value={t.accessCode} isPassword/>
            <e.NumberBox label="Volume" value={t.volume} unit={t.units.get()} hideUnit min={0}
                         atEnd={<e.Select value={t.units} list={[liters, cubicMeters, cubicFeet]}
                                          getLabel={u => u.suffix} labelPlacement="none" label="Volume unit"/>}/>
            <e.NumberBox label="Temperature" value={t.temperature} unit={celsius} step={0.5}
                         tooltip="Arrow keys and the mouse wheel change it by 0.5 °C"/>
            <e.Stepper label="Inlets" value={t.inlets} min={0} max={8}/>
            <e.Slider label="Fill level" value={t.fillPercent} min={0} max={100} unit="%"/>
            <m.ProgressBar value={demo.tank.fillPercent} max={100} aria-label="Fill level gauge"/>
            <e.RadioGroup label="Shape" value={t.shape} list={['cylinder', 'sphere', 'box'] as const}
                          getLabel={s => s[0].toUpperCase() + s.slice(1)}/>
            <e.Select label="Fluid" value={t.fluid} list={['water', 'oil', 'brine']}/>
            <e.CheckBox label="Heated" labelAfter value={t.heated} tooltip="Keeps the fluid above freezing"/>
            <e.Switch label="Alarms" value={t.alarms}/>
            <e.DateBox label="Inspected" value={t.inspected}/>
            <e.TimeBox label="Shift starts" value={t.shiftStart}/>
            <e.DateTimeBox label="Last filled" value={t.lastFilled}/>
            {/* `preview` says when a color is chosen (not merely dragged over), for the recent colors */}
            <e.ColorSelect label="Map color" value={t.mapColor} noneLabel="Default color" noneColor="#0080ff"
                           allowTransparent presets={[ColorBlindPresets, recentColors.get()]}
                           preview={(color, isBeingSet) => {
                               if (isBeingSet && color !== undefined) {
                                   recentColors.set([color, ...recentColors.get()
                                       .filter(old => !isSameColor(old, color))].slice(0, 6));
                               }
                           }}/>
            <e.TextArea label="Notes" value={t.notes} placeholder="Anything unusual about this tank"/>
            <c.FlexRow>
                <m.Button primary onClick={() => showMsg('Saved (not really)', 1500)}>Save</m.Button>
                <m.Button tooltip="Restores the values from the last save" onClick={revertTank}>Revert</m.Button>
            </c.FlexRow>
            <c.FlexRow style={{ flexWrap: 'wrap' }}>
                {(['secondary', 'error', 'warning', 'info', 'success'] as const).map(color =>
                    <m.Button key={color} color={color}>{color}</m.Button>)}
            </c.FlexRow>
        </c.FlexCol>
    );
});
