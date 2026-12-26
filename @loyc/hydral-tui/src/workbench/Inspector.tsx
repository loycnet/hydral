import '@loyc/hydral/react/colorSelect';
import '@loyc/hydral/react/dateBox';

import { convertHslaToColor, Unit } from '@loyc/hydral';
import {
    c, e, initUi, m, reactive, simpleReactivityAdapter, useClipboard, useHeldState, type MenuItem,
    type ElementKeyEvent,
} from '@loyc/hydral/react';

import { getKeyName } from '../ansi/input.js';
import { loadLayoutEngine } from '../host/layout.js';
import { startSession, type TuiOptions } from '../host/session.js';
import { tuiHead } from '../widgets/head.js';
import { describeInput, escapeBytes, getInputName, InspectedSession } from './InspectedSession.js';
import { formatReport, getTerminalFacts } from './report.js';

// The terminal inspector, which `npx @loyc/hydral-tui` opens. It helps people who make apps with this
// package to choose keys that terminals send, and to find out why an app looks or acts differently in
// somebody's terminal, and shows newcomers what the widgets look like in theirs.

/** Shows the inspector in a terminal. */
export async function startInspector(options: TuiOptions = {}): Promise<InspectedSession> {
    initUi({ heads: tuiHead, reactivity: simpleReactivityAdapter });
    await loadLayoutEngine();
    const session = new InspectedSession(options);
    return startSession(session, <Inspector session={session}/>);
}

/** Colors that read well on dark and light backgrounds, unless a theme has others. */
const mutedStyle = { color: 'var(--h-muted, #808894)' };

const Inspector = reactive(function Inspector({ session }: { session: InspectedSession }) {
    const tab = useHeldState('widgets');
    return (
        <c.Tabs aria-label="Pages" selected={tab} style={{ height: '100%' }}
                atEnd={<m.Span style={mutedStyle}>Ctrl+C quits</m.Span>}
                tabs={[
                    { id: 'widgets', label: 'Widgets', content: <WidgetsPage/> },
                    { id: 'input', label: 'Keys and mouse', content: <InputPage session={session}/> },
                    { id: 'terminal', label: 'Terminal', content: <TerminalPage session={session}/> },
                ]}/>
    );
});

const liters = new Unit('L', 1000, { decimals: 0 });
const wells = Array.from({ length: 10000 }, (_, i) => `Well ${String(i + 1).padStart(5, '0')}`);
const fluids = ['Water', 'Brine', 'Crude oil', 'Condensate', 'Diesel'];

/** Widgets to try, and the keys that work in every app. */
const WidgetsPage = reactive(function WidgetsPage() {
    const name = useHeldState('Tank 7'), volume = useHeldState(1.5), fill = useHeldState(40);
    const shape = useHeldState('Sphere'), fluid = useHeldState('Brine'), alarms = useHeldState(true);
    const inspected = useHeldState(new Date(2026, 11, 24)), color = useHeldState('#4aa3ff');
    const well = useHeldState('Well 00042'), message = useHeldState('');
    const menu: MenuItem[] = ['Empty', 'Refill', 'Inspect'].map(label =>
        ({ label, onClick: () => message.set(`${label}: ${name.get()}`) }));
    return (
        <c.FlexCol gap={20}>
            <c.Div>
                <m.Span class="b">Tab</m.Span> moves the focus, <m.Span class="b">F1</m.Span> hovers the focused widget,
                {' '}<m.Span class="b">Shift+F10</m.Span> right-clicks it, <m.Span class="b">F8</m.Span> lets the arrow
                keys move a pointer, and <m.Span class="b">F12</m.Span> turns the mouse off.
            </c.Div>
            <c.FlexRow gap={20} style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <c.GroupBox title="Form" style={{ width: 460 }}>
                    <e.TextBox label="Name" value={name} tooltip="Shown on the site map"/>
                    <e.NumberBox label="Volume" value={volume} unit={liters} min={0} step={0.1}/>
                    <e.Slider label="Fill level" value={fill} min={0} max={100} unit="%"/>
                    <e.RadioGroup label="Shape" value={shape} list={['Cylinder', 'Sphere', 'Box']}/>
                    <e.Select label="Fluid" value={fluid} list={fluids}/>
                    <e.DateBox label="Inspected" value={inspected}/>
                    <e.ColorSelect label="Map color" value={color}/>
                    <e.Switch label="Alarms" value={alarms}/>
                    <c.FlexRow>
                        <m.Button primary onClick={() => message.set(`Saved ${name.get()}`)}>Save</m.Button>
                        <m.MenuButton items={menu}>Tank</m.MenuButton>
                        <m.Span>{message.get()}</m.Span>
                    </c.FlexRow>
                </c.GroupBox>
                <c.GroupBox title="10,000 rows" style={{ width: 260 }}>
                    <e.ListBox label="Well" labelPlacement="none" value={well} list={wells}/>
                    <m.ProgressBar value={fill.get()} max={100} aria-label="Fill level"/>
                </c.GroupBox>
            </c.FlexRow>
            <c.Div>
                The same components run in browsers and in React Native:
                {' '}<m.Link href="https://hydral.loyc.net">hydral.loyc.net</m.Link>
            </c.Div>
        </c.FlexCol>
    );
});

/** Shows what an app gets for each key and mouse event. */
const InputPage = reactive(function InputPage({ session }: { session: InspectedSession }) {
    return (
        <c.FlexCol gap={20}>
            <c.Div>
                Press keys here to see which ones reach an app, and what they are named in <m.Span class="code">KeyBindings</m.Span>.
                If nothing shows up, the terminal kept the key for itself. If another key shows up, the terminal
                sends both alike. “Ignored” means that the terminal sent something that apps do not get.
            </c.Div>
            <c.Div tuiBox={{ tabIndex: 0 }} onKeyDown={keepKey} style={catcherStyle}>
                While this box has the focus, only Tab, Shift+Tab and Ctrl+C do what they usually do.
            </c.Div>
            <c.Grid columns="180px 1fr 200px">
                <c.GridRow class="b"><m.Span>Event</m.Span><m.Span>Details</m.Span><m.Span>Bytes</m.Span></c.GridRow>
                {session.log.get().map(({ id, bytes, input }) => (
                    <c.GridRow key={id}>
                        <m.Span>{input ? getInputName(input) : 'Ignored'}</m.Span>
                        <m.Span>{input && describeInput(input)}</m.Span>
                        <m.Span>{escapeBytes(bytes)}</m.Span>
                    </c.GridRow>
                ))}
            </c.Grid>
        </c.FlexCol>
    );

    function keepKey(e: ElementKeyEvent) {
        if (!['Tab', 'Shift+Tab', 'Ctrl+C'].includes(getKeyName(e)))
            e.preventDefault();
    }
});

const catcherStyle = {
    padding: '0 10px', border: '1px solid var(--h-line, #808894)',
    '&:focus': { borderColor: 'var(--h-accent, #3b8ee0)' },
};
const hues = Array.from({ length: 60 }, (_, i) => convertHslaToColor({ h: i * 6, s: 1, l: 0.5, a: 1 }));

/** Texts that some terminals draw with other widths than the head assumes, and those widths. */
const widthSamples: [string, number][] = [['漢字', 4], ['🐉🔥', 4], ['é●ⓘ▲', 4]];

/** Shows what the terminal supports, and samples that show what it draws wrong. */
const TerminalPage = reactive(function TerminalPage({ session }: { session: InspectedSession }) {
    const clipboard = useClipboard();
    const facts = getTerminalFacts(session);
    return (
        <c.FlexCol gap={20}>
            <c.Grid columns="180px 1fr">
                {facts.map(([name, value, note]) => (
                    <c.GridRow key={name}>
                        <m.Span class="b">{name}</m.Span>
                        <m.Span>{value}{note && <m.Span style={mutedStyle}>{`  ${note}`}</m.Span>}</m.Span>
                    </c.GridRow>
                ))}
            </c.Grid>
            <c.FlexRow>
                <m.Button onClick={() => clipboard.writeText(formatReport(facts))}>Copy as text</m.Button>
            </c.FlexRow>
            <c.GroupBox title="What should look right" style={{ width: 640 }}>
                <m.Span>{hues.map(color => <m.Span key={color} style={{ color }}>█</m.Span>)}</m.Span>
                <m.Span>
                    <m.Span style={{ fontWeight: 'bold' }}>Bold</m.Span>
                    {', '}<m.Span style={{ fontStyle: 'italic' }}>italic</m.Span>
                    {', '}<m.Span style={{ textDecorationLine: 'underline' }}>underlined</m.Span>
                    {', '}<m.Span style={{ textDecorationLine: 'line-through' }}>struck out</m.Span>
                </m.Span>
                {widthSamples.map(([sample, cells]) => (
                    <m.Span key={sample}>{`│${sample}│ is as wide as │${'─'.repeat(cells)}│`}</m.Span>
                ))}
            </c.GroupBox>
        </c.FlexCol>
    );
});
