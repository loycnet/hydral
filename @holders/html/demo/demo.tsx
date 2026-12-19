import { makeAutoObservable } from 'mobx';
import { createRoot } from 'react-dom/client';

// *** When using the npm packages, import '@holders/html' instead of '../src/index.js' ***
import { holdProps, Message, Unit, type ValidationIssues } from '@holders/core';
import { mobxReactivityAdapter } from '@holders/core/mobx';
import {
    c, e, initUi, IssuesContext, LabelPlacementContext, m, MessageBoxProvider, reactive, ReadOnlyContext,
    TooltipModeContext, useHeldState, type LabelPlacement, type TooltipMode,
} from '@holders/core/react';
import { htmlHead } from '../src/index.js';
import { OverlaysDemo } from './OverlaysDemo.js';
import { LayoutDemo } from './LayoutDemo.js';
import { ListsDemo } from './ListsDemo.js';

// The model is a MobX observable, so widgets and the model display update when it changes
initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });

const cubicMeters = new Unit('m³', 1, { decimals: 2 });
const liters = new Unit('L', 1000, { decimals: 0 });
const cubicFeet = new Unit('ft³', 35.3147, { decimals: 1 });
const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 1 });

class Tank {
    name = 'Tank 7';
    notes = '';
    volume = 1.5; // m³
    temperature = 293.15; // K
    fillPercent = 40;
    heated = false;
    alarms = true;
    shape: 'cylinder' | 'sphere' | 'box' = 'cylinder';
    fluid = 'water';
    units: Unit = liters;
}

const tank = makeAutoObservable(new Tank());

const Demo = reactive(function Demo() {
    const placement = useHeldState<LabelPlacement>('left');
    const tooltipMode = useHeldState<TooltipMode>('infotip');
    const readOnly = useHeldState(false);
    const showIssues = useHeldState(false);
    const t = holdProps(tank, ['name', 'notes', 'volume', 'temperature', 'fillPercent', 'heated', 'alarms', 'shape',
                               'fluid', 'units']);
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
            <pre className="model">{JSON.stringify(tank, (key, v) => v instanceof Unit ? v.name : v, 2)}</pre>
            <OverlaysDemo/>
            <LayoutDemo/>
            <ListsDemo/>
        </c.FlexCol>
    );
});

const TankForm = reactive(function TankForm({ t }: { t: ReturnType<typeof holdProps<Tank, keyof Tank>> }) {
    const units = t.units.get();
    const inlets = useHeldState(2);
    return (
        <c.FlexCol gap={10} style={{ maxWidth: 'min(100%, 560px)' }}>
            <e.TextBox label="Name" value={t.name} tooltip="Shown on the site map" htmlInput={{ autoComplete: 'off' }}/>
            <e.NumberBox label="Volume" value={t.volume} unit={units} hideUnit min={0}
                         atEnd={<e.Select value={t.units} options={[liters, cubicMeters, cubicFeet]}
                                          optionLabel={u => u.suffix} labelPlacement="none" label="Volume unit"
                                          style={{ '& > control > frame': { borderColor: 'transparent' } }}/>}/>
            <e.NumberBox label="Temperature" value={t.temperature} unit={celsius} step={0.5}
                         tooltip="Arrow keys and the mouse wheel change it by 0.5 °C"/>
            <e.Stepper label="Inlets" value={inlets} min={0} max={8}/>
            <e.Slider label="Fill level" value={t.fillPercent} min={0} max={100} unit="%"/>
            <e.RadioGroup label="Shape" value={t.shape} options={['cylinder', 'sphere', 'box'] as const}
                          optionLabel={s => s[0].toUpperCase() + s.slice(1)}/>
            <e.Select label="Fluid" value={t.fluid} options={['water', 'oil', 'brine']}/>
            <e.CheckBox label="Heated" labelAfter value={t.heated} tooltip="Keeps the fluid above freezing"/>
            <e.Switch label="Alarms" value={t.alarms}/>
            <e.TextArea label="Notes" value={t.notes} placeholder="Anything unusual about this tank"/>
            <c.FlexRow>
                <m.Button primary onClick={() => alert('Saved (not really)')}>Save</m.Button>
                <m.Button tooltip="Restores the values from the last save" onClick={() => location.reload()}>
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

createRoot(document.getElementById('app')!).render(<MessageBoxProvider><Demo/></MessageBoxProvider>);
