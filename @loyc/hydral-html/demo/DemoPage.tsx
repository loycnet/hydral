// Plain widgets, which register themselves in the registries when imported
import '@loyc/hydral/react/dateBox';
import '@loyc/hydral/react/timeBox';
import '@loyc/hydral/react/dateTimeBox';
import '@loyc/hydral/react/colorSelect';

import { makeAutoObservable, runInAction } from 'mobx';

import { colorBlindPresets, holdProps, Message, Unit, type ValidationIssues } from '@loyc/hydral';
import {
    c, e, isSameColor, IssuesContext, LabelPlacementContext, m, reactive, ReadOnlyContext, TooltipModeContext,
    useHeldState, useMessageBox, type LabelPlacement, type TooltipMode,
} from '@loyc/hydral/react';
import { LayoutDemo } from './LayoutDemo.js';
import { ListsDemo } from './ListsDemo.js';
import { ModelView } from './ModelView.js';
import { OverlaysDemo } from './OverlaysDemo.js';

const cubicMeters = new Unit('m³', 1, { decimals: 2 });
const liters = new Unit('L', 1000, { decimals: 0 });
const cubicFeet = new Unit('ft³', 35.3147, { decimals: 1 });
const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });

class Tank {
    name = 'Tank 7';
    accessCode = 'hunter2';
    notes = '';
    volume = 1.5; // m³
    temperature = 293.15; // K
    fillPercent = 40;
    heated = false;
    alarms = true;
    inspected = new Date(Date.UTC(2026, 10, 30)); // a date, at midnight UTC
    shiftStart = 7.5 * 3_600_000; // a time of day, in milliseconds
    lastFilled = new Date(2026, 11, 21, 14, 30);
    mapColor: string | undefined = undefined; // undefined: the map's default color
    shape: 'cylinder' | 'sphere' | 'box' = 'cylinder';
    fluid = 'water';
    units: Unit = liters;
}

const tank = makeAutoObservable(new Tank());

/** The demo's page, which the HTML-based heads' demos and the terminal head's demo show. Labels
 *  start where `initialPlacement` says. */
export const DemoPage = reactive(function DemoPage(p: { initialPlacement: LabelPlacement }) {
    const placement = useHeldState<LabelPlacement>(p.initialPlacement);
    const tooltipMode = useHeldState<TooltipMode>('infotip');
    const readOnly = useHeldState(false);
    const showIssues = useHeldState(false);
    const t = holdProps(tank, ['name', 'accessCode', 'notes', 'volume', 'temperature', 'fillPercent', 'heated',
                               'alarms', 'inspected', 'shiftStart', 'lastFilled', 'mapColor', 'shape', 'fluid',
                               'units']);
    const issues: ValidationIssues = new Map(showIssues.get() ? [
        ['name', [new Message('Tank names must be unique; "Tank 7" is taken', 'Error', 'Name taken')]],
        ['fillPercent', [new Message('Above 90% the tank may overflow when heated', 'Warning')]],
    ] : []);
    return (
        <c.FlexCol gap={16}>
            <c.FlexRow gap={16} style={{ flexWrap: 'wrap' }}>
                <e.SegmentedControl label="Labels" labelPlacement="top" value={placement}
                                    options={['left', 'top', 'border', 'none'] as const}/>
                <e.SegmentedControl label="Tooltips" labelPlacement="top" value={tooltipMode}
                                    options={['infotip', 'title'] as const}/>
                <c.FlexCol gap={4}>
                    <e.Switch label="Read-only" labelAfter value={readOnly}/>
                    <e.Switch label="Show validation issues" labelAfter value={showIssues}/>
                </c.FlexCol>
            </c.FlexRow>
            <LabelPlacementContext.Provider value={placement.get()}>
                <TooltipModeContext.Provider value={tooltipMode.get()}>
                    <ReadOnlyContext.Provider value={readOnly.get()}>
                        <IssuesContext.Provider value={issues}>
                            <TankForm t={t}/>
                        </IssuesContext.Provider>
                    </ReadOnlyContext.Provider>
                </TooltipModeContext.Provider>
            </LabelPlacementContext.Provider>
            <ModelView model={tank}/>
            <OverlaysDemo/>
            <LayoutDemo/>
            <ListsDemo/>
        </c.FlexCol>
    );
});

const TankForm = reactive(function TankForm({ t }: { t: ReturnType<typeof holdProps<Tank, keyof Tank>> }) {
    const units = t.units.get();
    const inlets = useHeldState(2);
    const recentColors = useHeldState<string[]>([]);
    const showMsg = useMessageBox();
    return (
        <c.FlexCol gap={10} style={{ maxWidth: 560 }}>
            <e.TextBox label="Name" value={t.name} tooltip="Shown on the site map" htmlInput={{ autoComplete: 'off' }}/>
            <e.TextBox label="Access code" value={t.accessCode} isPassword/>
            <e.NumberBox label="Volume" value={t.volume} unit={units} hideUnit min={0}
                         atEnd={<e.Select value={t.units} options={[liters, cubicMeters, cubicFeet]}
                                          optionLabel={u => u.suffix} labelPlacement="none" label="Volume unit"
                                          style={unitPickerStyle}/>}/>
            <e.NumberBox label="Temperature" value={t.temperature} unit={celsius} step={0.5}
                         tooltip="Arrow keys and the mouse wheel change it by 0.5 °C"/>
            <e.Stepper label="Inlets" value={inlets} min={0} max={8}/>
            <e.Slider label="Fill level" value={t.fillPercent} min={0} max={100} unit="%"/>
            <m.ProgressBar value={t.fillPercent.get()} max={100} aria-label="Fill level gauge"/>
            <e.RadioGroup label="Shape" value={t.shape} options={['cylinder', 'sphere', 'box'] as const}
                          optionLabel={s => s[0].toUpperCase() + s.slice(1)}/>
            <e.Select label="Fluid" value={t.fluid} options={['water', 'oil', 'brine']}/>
            <e.CheckBox label="Heated" labelAfter value={t.heated} tooltip="Keeps the fluid above freezing"/>
            <e.Switch label="Alarms" value={t.alarms}/>
            <e.DateBox label="Inspected" value={t.inspected}/>
            <e.TimeBox label="Shift starts" value={t.shiftStart}/>
            <e.DateTimeBox label="Last filled" value={t.lastFilled}/>
            {/* `preview` says when a color is chosen (not merely dragged over), for the recent colors */}
            <e.ColorSelect label="Map color" value={t.mapColor} noneLabel="Default color" noneColor="#0080ff"
                           allowTransparent presets={[colorBlindPresets, recentColors.get()]}
                           preview={(color, isBeingSet) => {
                               if (isBeingSet && color !== undefined) {
                                   recentColors.set([color, ...recentColors.get()
                                       .filter(old => !isSameColor(old, color))].slice(0, 6));
                               }
                           }}/>
            <e.TextArea label="Notes" value={t.notes} placeholder="Anything unusual about this tank"/>
            <c.FlexRow>
                <m.Image src={tankPicture} alt="Tank" fit="contain" style={{ width: 60, height: 40 }}/>
                <c.Div>See the <m.Link href="https://loyc.net/" newTab>Loyc site</m.Link> for more tanks.</c.Div>
            </c.FlexRow>
            <c.FlexRow>
                <m.Button primary onClick={() => showMsg('Saved (not really)', 1500)}>Save</m.Button>
                <m.Button tooltip="Restores the values from the last save"
                          onClick={() => runInAction(() => Object.assign(tank, new Tank()))}>
                    Revert
                </m.Button>
            </c.FlexRow>
            <c.FlexRow style={{ flexWrap: 'wrap' }}>
                {(['secondary', 'error', 'warning', 'info', 'success'] as const).map(color =>
                    <m.Button key={color} color={color}>{color}</m.Button>)}
            </c.FlexRow>
        </c.FlexCol>
    );
});

/** A drawing of a tank, half full, for `m.Image` (whose terminal head shows its alt text). */
const tankPicture = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="6" y="3" width="28" height="34" rx="5" '
    + 'fill="#cbd5e1"/><path d="M6 20h28v12a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill="#0369a1"/></svg>');

/** Hides the frame of the unit picker inside the Volume box, in the HTML head and the MUI head. */
const unitPickerStyle = {
    '& > control > frame': { borderColor: 'transparent' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
};
