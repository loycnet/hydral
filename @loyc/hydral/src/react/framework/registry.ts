import { createElement, lazy, Suspense, type ReactNode } from 'react';

import type { StyleSheet } from '../../css/types.js';
import { setLanguage, setTranslators, type Translator } from '../../language/translation.js';
import { makeGenericEditors, type GenericEditors } from './genericEditors.js';
import { setReactivityAdapter, type ReactivityAdapter } from '../../holders/reactivity.js';
import type { AnyComponent } from '../all-purpose/reactivity.js';

import type {
    ButtonBarProps, ButtonProps, CheckBoxGroupProps, CheckBoxProps, ComboBoxProps, ContextMenuProps, DivProps,
    FieldEditorFrameProps, FlexProps, HeadingProps, HtmlProps, IconProps, ImageProps, InfoTipProps, LinkProps,
    ListBoxProps, MenuButtonProps, MenuProps, ModalProps, NumberBoxProps, PopupProps, ProgressBarProps, RadioGroupProps,
    SegmentedControlProps, SelectProps, SliderProps, SpanProps, StepperButtonsProps, StepperProps, SwitchProps,
    TabPanelsProps, TabsProps, TabStripProps, TextAreaProps, TextBoxProps, ToggleButtonsProps,
} from '../contracts/contracts.js';
import type {
    DraggableProps, ExpanderProps, GridProps, GridRowProps, GroupBoxProps, ScrollBarProps, ScrollerProps,
    SeparatorProps, SplitPaneProps,
} from '../contracts/layoutContracts.js';
import type { SvgElements, SvgImplementations, SvgProps } from '../contracts/svg.js';

// The widget registries. Head-neutral code renders `<e.TextBox .../>`, and the widgets of the head
// that `initUi()` installed appear. Library widgets also reach each other through these
// registries, so that replacing an entry (`e.TextBox = MyTextBox`) affects every widget that
// uses it. Packages can add widgets by augmenting Editors, Containers or MiscComponents;
// added entries should be optional, since not every head provides them. "Plain" widgets, made only
// of registry widgets, are the exception: their modules (such as `@loyc/hydral/react/dateBox`) add
// a required entry and fill it with a default (see `setRegistryDefaults`) when imported.

/** Widgets that edit a value in a holder. `GenericEditors` has those named after a type of value. */
export interface Editors extends GenericEditors {
    /** A text box. It edits a string, or with `parse` and `stringify`, a value of another type.
     *  @example
     *  ```tsx demo
     *  const name = useHeldState('Tank 7'), pin = useHeldState('1234');
     *  return (
     *      <c.FlexCol>
     *          <e.TextBox label="Name" value={name} placeholder="Name of the tank" tooltip="As on the map"/>
     *          <e.TextBox label="Valve PIN" value={pin} placeholder="4 digits" isPassword keepBadText
     *                     parse={text => /^\d{4}$/.test(text) ? text : new Error('Enter 4 digits')}
     *                     tooltip="Opens the valve" atStart={<m.Span>#</m.Span>}/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    TextBox<T = string>(props: TextBoxProps<T>): ReactNode;
    /** A text box of several lines.
     *  @example
     *  ```tsx demo
     *  const notes = useHeldState('Cleaned in May.\nInspect the valve.');
     *  return <e.TextArea label="Notes" value={notes} placeholder="Any problems?" tooltip="For inspectors"/>;
     *  ``` */
    TextArea<T = string>(props: TextAreaProps<T>): ReactNode;
    /** A text box for a number, with an optional unit. `value` stays in the base unit (cubic meters
     *  below) whatever unit the user sees and types.
     *  @example
     *  ```tsx demo
     *  import { Unit } from '@loyc/hydral';
     *
     *  const volume = useHeldState<number | undefined>(1.5);
     *  return (
     *      <c.FlexCol>
     *          <e.NumberBox label="Volume" value={volume} unit="m³" min={0} max={5} tooltip="At 15 °C"/>
     *          <e.NumberBox label="In liters" value={volume} unit={new Unit('L', 1000)} decimals={0}
     *                       min={0} max={5} step={0.1} blank={undefined} placeholder="Unknown"
     *                       tooltip="The same volume; erase it if it is unknown"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    NumberBox<T extends number | undefined = number>(props: NumberBoxProps<T>): ReactNode;
    /** A slider that edits a number between `min` and `max`. With `blank`, a × after the value clears it.
     *  @example
     *  ```tsx demo
     *  const level = useHeldState(40), limit = useHeldState<number | undefined>(80);
     *  return (
     *      <c.FlexCol>
     *          <e.Slider label="Level" value={level} min={0} max={100} unit="%" tooltip="Of its capacity"/>
     *          <e.Slider label="Limit" value={limit} min={0} max={100} step={5} decimals={0} unit="%"
     *                    blank={undefined} tooltip="The × removes the limit"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Slider<T extends number | undefined = number>(props: SliderProps<T>): ReactNode;
    /** The value of a number holder, after buttons that step it (see `Stepper` in this package,
     *  which heads install). With `blank`, a × after the value clears it.
     *  @example
     *  ```tsx demo
     *  const copies = useHeldState(1), delay = useHeldState<number | undefined>(10);
     *  return (
     *      <c.FlexCol>
     *          <e.Stepper label="Copies" value={copies} min={1} max={9} tooltip="Of each page"/>
     *          <e.Stepper label="Delay" value={delay} min={0} max={60} step={5} unit="min" blank={undefined}
     *                     tooltip="The × removes the delay"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Stepper<T extends number | undefined = number>(props: StepperProps<T>): ReactNode;
    /** A box that is checked while its holder holds true.
     *  @example
     *  ```tsx demo
     *  const alarms = useHeldState(true);
     *  return <e.CheckBox label="Alarms" value={alarms} labelAfter tooltip="Sounds when the tank is full"/>;
     *  ``` */
    CheckBox(props: CheckBoxProps): ReactNode;
    /** An on/off switch, which edits a boolean as a CheckBox does.
     *  @example
     *  ```tsx demo
     *  const pump = useHeldState(false);
     *  return <e.Switch label="Pump" value={pump} labelAfter tooltip="Fills the tank while it is on"/>;
     *  ``` */
    Switch(props: SwitchProps): ReactNode;
    /** A radio button for each option, to choose one of.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere'), volume = useHeldState<number | undefined>(1000);
     *  return (
     *      <c.FlexCol>
     *          <e.RadioGroup label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>
     *          <e.RadioGroup label="Volume" value={volume} list={[500, 1000, 2000]} getLabel={liters => `${liters} L`}
     *                        noneLabel="Unknown" tooltip="As written on the tank"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    RadioGroup<T>(props: RadioGroupProps<T>): ReactNode;
    /** Joined buttons, one for each option, to choose one of.
     *  @example
     *  ```tsx demo
     *  const size = useHeldState('M'), speed = useHeldState<number | undefined>(2);
     *  return (
     *      <c.FlexCol>
     *          <e.SegmentedControl label="Size" value={size} list={['S', 'M', 'L']} tooltip="Of the tank"/>
     *          <e.SegmentedControl label="Speed" value={speed} list={[1, 2, 3]} getLabel={speed => `${speed}×`}
     *                              noneLabel="Auto" tooltip="How fast the pump runs"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    SegmentedControl<T>(props: SegmentedControlProps<T>): ReactNode;
    /** A drop-down list of options to choose one of.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere'), volume = useHeldState<number | undefined>(1000);
     *  return (
     *      <c.FlexCol>
     *          <e.Select label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>
     *          <e.Select label="Volume" value={volume} list={[500, 1000, 2000]} getLabel={liters => `${liters} L`}
     *                    noneLabel="Unknown" searchable tooltip="As written on the tank"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Select<T>(props: SelectProps<T>): ReactNode;

    /** A list of options, always visible. Give it `value` to choose one option, `selection` to choose
     *  any number of them, or neither just to show them.
     *  @example
     *  ```tsx demo
     *  const planet = useHeldState('Earth'), visited = useHeldState(['Venus', 'Mars']);
     *  const planets = ['Mercury', 'Venus', 'Earth', 'Mars'];
     *  return (
     *      <c.FlexCol>
     *          <e.ListBox label="Planet" value={planet} list={planets} tooltip="Where the tank is"/>
     *          <e.ListBox label="Visited" selection={visited} list={planets} selMode="invertCtrl"
     *                     getLabel={planet => `${planets.indexOf(planet) + 1}. ${planet}`}
     *                     placeholder="No planets" tooltip="Click a planet to add or remove it"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    ListBox<T>(props: ListBoxProps<T>): ReactNode;
    /** A text box whose options are suggestions, listed while they match the text.
     *  @example
     *  ```tsx demo
     *  const fruit = useHeldState(''), fruits = ['Apple', 'Apricot', 'Banana', 'Cherry'];
     *  return <e.ComboBox label="Fruit" value={fruit} list={fruits} placeholder="Any" tooltip="Try 'ap'"/>;
     *  ``` */
    ComboBox<T = string>(props: ComboBoxProps<T>): ReactNode;
    /** Joined push buttons, of which any number can be pressed.
     *  @example
     *  ```tsx demo
     *  const styles = useHeldState(['Bold']), pumps = useHeldState([1, 3]);
     *  return (
     *      <c.FlexCol>
     *          <e.ToggleButtons label="Style" value={styles} list={['Bold', 'Italic', 'Underline']}/>
     *          <e.ToggleButtons label="Pumps" value={pumps} list={[1, 2, 3]} getLabel={n => `Pump ${n}`}
     *                           tooltip="Those that are running"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    ToggleButtons<T>(props: ToggleButtonsProps<T>): ReactNode;
    /** A CheckBox for each option, of which any number can be checked.
     *  @example
     *  ```tsx demo
     *  const days = useHeldState(['Monday']), pumps = useHeldState([1, 3]);
     *  return (
     *      <c.FlexCol>
     *          <e.CheckBoxGroup label="Days" value={days} list={['Monday', 'Tuesday', 'Wednesday']}/>
     *          <e.CheckBoxGroup label="Pumps" value={pumps} list={[1, 2, 3]} getLabel={n => `Pump ${n}`}
     *                           tooltip="Those that run on the chosen days"/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    CheckBoxGroup<T>(props: CheckBoxGroupProps<T>): ReactNode;
}

/** Widgets that contain and arrange other widgets. */
export interface Containers {
    /** Widgets side by side, with a gap between them.
     *  @example
     *  ```tsx demo
     *  <c.FlexRow gap={12} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
     *      <m.Button>Back</m.Button>
     *      <m.Span>Page 2 of 3</m.Span>
     *      <m.Button>Next</m.Button>
     *  </c.FlexRow>
     *  ``` */
    FlexRow(props: FlexProps): ReactNode;
    /** Widgets below each other, with a gap between them.
     *  @example
     *  ```tsx demo
     *  <c.FlexCol gap={12} style={{ alignItems: 'center', padding: 8 }}>
     *      <m.Span>First</m.Span>
     *      <m.Span>The second is wider</m.Span>
     *  </c.FlexCol>
     *  ``` */
    FlexCol(props: FlexProps): ReactNode;
    /** A container with `display: block`: inline children (text, `m.Span`s) flow in paragraphs
     *  and block children stack, as in an HTML `<div>`.
     *  @example
     *  ```tsx demo
     *  <c.Div style={{ maxWidth: 200, padding: 8 }}>
     *      The tank is <m.Span style={{ fontWeight: 'bold' }}>almost full</m.Span>, so close the valve.
     *  </c.Div>
     *  ``` */
    Div(props: DivProps): ReactNode;
    /** Cells in columns, as in a CSS grid, standing in for HTML's `<table>` (see `GridProps`).
     *  @example
     *  ```tsx demo
     *  <c.Grid columns="auto 1fr" style={{ gap: 10 }}>
     *      <m.Span>Tank 7</m.Span><m.Span>1500 L</m.Span>
     *      <m.Span>Tank 8</m.Span><m.Span>320 L</m.Span>
     *  </c.Grid>
     *  ``` */
    Grid(props: GridProps): ReactNode;
    /** A row of a Grid, whose children are its cells.
     *  @example
     *  ```tsx demo
     *  <c.Grid columns="100px 1fr">
     *      <c.GridRow style={{ fontWeight: 'bold' }}><m.Span>Tank</m.Span><m.Span>Volume</m.Span></c.GridRow>
     *      <c.GridRow><m.Span>Tank 7</m.Span><m.Span>1500 L</m.Span></c.GridRow>
     *  </c.Grid>
     *  ``` */
    GridRow(props: GridRowProps): ReactNode;

    /** Content shown above the page, next to an anchor, until the user closes it.
     *  @example
     *  ```tsx demo
     *  import type { Measurable } from '@loyc/hydral/react';
     *  import { useRef } from 'react';
     *
     *  const isOpen = useHeldState(false);
     *  const button = useRef<Measurable>(null);
     *  return (
     *      <c.FlexRow>
     *          <m.Button ref={button} onClick={() => isOpen.set(true)}>Show</m.Button>
     *          <c.Popup open={isOpen} anchor={button} beside style={{ padding: 12 }}>
     *              <m.Span>Press Escape to close this.</m.Span>
     *          </c.Popup>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Popup(props: PopupProps): ReactNode;
    /** A dialog that blocks the rest of the page while it is open.
     *  @example
     *  ```tsx demo
     *  const isOpen = useHeldState(false), level = useHeldState(40);
     *  return (
     *      <c.FlexRow>
     *          <m.Button onClick={() => isOpen.set(true)}>Empty the tank...</m.Button>
     *          <m.Span>{`Level: ${level.get()}%`}</m.Span>
     *          <c.Modal open={isOpen} title="Empty the tank?" closeOnBackdropClick
     *                   buttons={[{ label: 'Empty', primary: true, onClick: () => level.set(0) },
     *                             { label: 'Cancel', autoFocus: true }]}>
     *              <m.Span>This takes about an hour.</m.Span>
     *          </c.Modal>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Modal(props: ModalProps): ReactNode;
    /** A TabStrip (`m.TabStrip`) and the TabPanels of its tabs.
     *  @example
     *  ```tsx demo
     *  import Warning from '@loyc/hydral-icons/Warning';
     *
     *  const allTabs = [
     *      { id: 'level', label: 'Level', content: <m.Span>1500 L</m.Span> },
     *      { id: 'alarms', label: 'Alarms', content: <m.Span>No alarms</m.Span>,
     *        icon: <m.Icon icon={Warning}/>, closable: true },
     *  ];
     *  const selected = useHeldState('level'), tabs = useHeldState(allTabs);
     *  const close = (id: string) => tabs.set(tabs.get().filter(tab => tab.id !== id));
     *  return (
     *      <c.FlexCol gap={24}>
     *          <c.Tabs selected={selected} tabs={tabs.get()} onClose={close}/>
     *          <c.Tabs selected={selected} tabs={tabs.get()} vertical keepMounted onClose={close}
     *                  atEnd={<m.Button onClick={() => tabs.set(allTabs)}>Reopen</m.Button>}/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Tabs(props: TabsProps): ReactNode;
    /** The panels of tabs, which show the selected tab's `content`. `c.Tabs` has them; use them
     *  alone to choose the tab with another widget.
     *  @example
     *  ```tsx demo
     *  const selected = useHeldState('level');
     *  return (
     *      <c.FlexCol>
     *          <e.SegmentedControl label="Show" value={selected} list={['level', 'alarms']}/>
     *          <c.TabPanels selected={selected} keepMounted tabs={[
     *              { id: 'level', label: 'Level', content: <m.Span>1500 L</m.Span> },
     *              { id: 'alarms', label: 'Alarms', content: <m.Span>No alarms</m.Span> },
     *          ]}/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    TabPanels(props: TabPanelsProps): ReactNode;
    /** A row (or column) of joined buttons, each of which does something.
     *  @example
     *  ```tsx demo
     *  <c.FlexRow gap={24}>
     *      <c.ButtonBar>
     *          <m.Button>Cut</m.Button>
     *          <m.Button>Copy</m.Button>
     *          <m.Button disabled>Paste</m.Button>
     *      </c.ButtonBar>
     *      <c.ButtonBar vertical aria-label="Pump">
     *          <m.Button primary>Start</m.Button>
     *          <m.Button>Stop</m.Button>
     *      </c.ButtonBar>
     *  </c.FlexRow>
     *  ``` */
    ButtonBar(props: ButtonBarProps): ReactNode;

    /** Two panes with a separator between them, which the user drags to resize them.
     *  @example
     *  ```tsx demo
     *  const width = useHeldState(120);
     *  return (
     *      <c.SplitPane left={{ size: width, minSize: 60 }} style={{ height: 80 }}>
     *          <m.Span>Tanks</m.Span>
     *          <m.Span>{`The left pane is ${Math.round(width.get())} pixels wide`}</m.Span>
     *      </c.SplitPane>
     *  );
     *  ``` */
    SplitPane(props: SplitPaneProps): ReactNode;
    /** A scrolling area with adornments over its edges.
     *  @example
     *  ```tsx demo
     *  <c.Scroller direction="vertical" scrollBars="none" style={{ height: 120 }} adornments={[
     *      { at: 'top-left', content: <m.Span style={{ fontWeight: 'bold' }}>20 tanks</m.Span> },
     *      { at: 'right-bottom', content: <m.VScrollBar/> },
     *  ]}>
     *      <c.FlexCol>
     *          {Array.from({ length: 20 }, (_, i) => <m.Span key={i}>{`Tank ${i + 1}`}</m.Span>)}
     *      </c.FlexCol>
     *  </c.Scroller>
     *  ``` */
    Scroller(props: ScrollerProps): ReactNode;
    /** A frame around widgets, with a title in its top edge.
     *  @example
     *  ```tsx demo
     *  const alarms = useHeldState(true), limit = useHeldState(90);
     *  return (
     *      <c.GroupBox title="Safety" gap={12} style={{ maxWidth: 300 }}>
     *          <e.CheckBox label="Alarms" value={alarms}/>
     *          <e.NumberBox label="Limit" value={limit} unit="%"/>
     *      </c.GroupBox>
     *  );
     *  ``` */
    GroupBox(props: GroupBoxProps): ReactNode;
    /** A header that the user clicks to show or hide the widgets under it.
     *  @example
     *  ```tsx demo
     *  const isOpen = useHeldState(true);
     *  return (
     *      <c.FlexCol>
     *          <c.Expander title="Details"><m.Span>Built in 1998</m.Span></c.Expander>
     *          <c.Expander title={isOpen.get() ? 'Hide repairs' : 'Show repairs'} open={isOpen} gap={12}>
     *              <m.Span>New valve in 2015</m.Span>
     *              <m.Span>New pump in 2022</m.Span>
     *          </c.Expander>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Expander(props: ExpanderProps): ReactNode;

    /** The escape hatch to HTML features outside the widgets, such as floats, iframes, terminals
     *  and DOM refs: renders its `children` in heads that render to the DOM (see `isHtmlHead`),
     *  and its `fallback` in others.
     *  @example
     *  ```tsx demo
     *  <c.Html fallback={<m.Span>This head cannot show HTML.</m.Span>}>
     *      <kbd>Ctrl</kbd> + <kbd>S</kbd>
     *  </c.Html>
     *  ``` */
    Html(props: HtmlProps): ReactNode;
}

/** Other components. */
export interface MiscComponents {
    /** A button that calls `onClick`.
     *  @example
     *  ```tsx demo
     *  import Delete from '@loyc/hydral-icons/Delete';
     *
     *  const clicks = useHeldState(0), add = () => clicks.set(clicks.get() + 1);
     *  return (
     *      <c.FlexRow>
     *          <m.Button primary onClick={add} tooltip="Adds 1">{`Clicked ${clicks.get()} times`}</m.Button>
     *          <m.Button color="error" disabled={clicks.get() === 0} onClick={() => clicks.set(0)}
     *                    tooltip="Sets the count to 0" tooltipMode="title">
     *              <m.Icon icon={Delete}/> Reset
     *          </m.Button>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Button(props: ButtonProps): ReactNode;
    /** The frame around an editor's control: its label, adornments, InfoTip and message.
     *  @example
     *  ```tsx demo
     *  <m.FieldEditorFrame type="Status" label="Status" tooltip="Updated every minute"
     *                      atEnd={<m.Button>Stop</m.Button>}>
     *      <m.Span>Filling</m.Span>
     *  </m.FieldEditorFrame>
     *  ``` */
    FieldEditorFrame(props: FieldEditorFrameProps): ReactNode;
    /** An icon that shows its children in a bubble while the user points at it.
     *  @example
     *  ```tsx demo
     *  import Warning from '@loyc/hydral-icons/Warning';
     *
     *  return (
     *      <c.FlexRow>
     *          <m.Span>Volume</m.Span>
     *          <m.InfoTip>Measured at 15 °C</m.InfoTip>
     *          <m.InfoTip icon={<m.Icon icon={Warning}/>} iconLabel="Warning">The meter needs a repair</m.InfoTip>
     *      </c.FlexRow>
     *  );
     *  ``` */
    InfoTip(props: InfoTipProps): ReactNode;
    /** A run of text; use it instead of HTML elements such as `<span>` (see `SpanProps`).
     *  @example
     *  ```tsx demo
     *  <m.Span style={{ color: '#f00', fontWeight: 'bold' }} title="Since 9:30">Overflow!</m.Span>
     *  ``` */
    Span(props: SpanProps): ReactNode;
    /** The heading of a section, like HTML's `<h1>`...`<h6>` (see `HeadingProps`).
     *  @example
     *  ```tsx demo
     *  <m.Heading level={3} style={{ color: '#4682b4' }}>Tank 7</m.Heading>
     *  ``` */
    Heading(props: HeadingProps): ReactNode;
    /** An SVG surface whose children come from the `s` registry.
     *  @example
     *  ```tsx demo
     *  import { s } from '@loyc/hydral/react';
     *
     *  return (
     *      <m.Svg viewBox="0 0 120 60" width={120} height={60}>
     *          <s.Rect x={5} y={5} width={50} height={50} fill="steelblue"/>
     *          <s.Circle cx={90} cy={30} r={25} fill="orange"/>
     *      </m.Svg>
     *  );
     *  ``` */
    Svg(props: SvgProps): ReactNode;
    /** A stepper split diagonally into an increase and a decrease button (see `StepperDrawing`).
     *  @example
     *  ```tsx demo
     *  const count = useHeldState(5);
     *  return (
     *      <c.FlexRow>
     *          <m.Span>{String(count.get())}</m.Span>
     *          <m.StepperButtons stepBy={steps => count.set(count.get() + steps)}
     *                            control={{ label: 'Count', value: count.get() }}/>
     *      </c.FlexRow>
     *  );
     *  ``` */
    StepperButtons(props: StepperButtonsProps): ReactNode;
    /** A bar that fills as a task progresses, like HTML's `<progress>` (see `ProgressBarProps`).
     *  @example
     *  ```tsx demo
     *  <m.ProgressBar value={40} max={100} aria-label="Filling" style={{ width: 200 }}/>
     *  ``` */
    ProgressBar(props: ProgressBarProps): ReactNode;
    /** A picture from a URL, like HTML's `<img>` (see `ImageProps`).
     *  @example
     *  ```tsx demo
     *  <m.Image src="/favicon.svg" alt="Hydral's logo" fit="contain" style={{ width: 96, height: 64 }}/>
     *  ``` */
    Image(props: ImageProps): ReactNode;
    /** Content that opens a URL when clicked, like HTML's `<a href>` (see `LinkProps`).
     *  @example
     *  ```tsx demo
     *  <m.Link href="https://github.com/loycnet/hydral" newTab title="The sources">Hydral on GitHub</m.Link>
     *  ``` */
    Link(props: LinkProps): ReactNode;
    /** A small picture in the color of the text, such as a Material icon (see `IconProps`).
     *  @example
     *  ```tsx demo
     *  import CheckCircle from '@loyc/hydral-icons/CheckCircle';
     *
     *  return <m.Icon icon={CheckCircle} size={32} aria-label="Done" style={{ color: '#2e7d32' }}/>;
     *  ``` */
    Icon(props: IconProps): ReactNode;

    /** A popup menu, whose items can have submenus. `m.MenuButton` and `m.ContextMenu` open one for
     *  you.
     *  @example
     *  ```tsx demo
     *  import Delete from '@loyc/hydral-icons/Delete';
     *  import type { Measurable } from '@loyc/hydral/react';
     *  import { useRef } from 'react';
     *
     *  const isOpen = useHeldState(false), isLocked = useHeldState(false), level = useHeldState(40);
     *  const button = useRef<Measurable>(null);
     *  return (
     *      <c.FlexRow>
     *          <m.Button ref={button} onClick={() => isOpen.set(true)}>Actions</m.Button>
     *          <m.Span>{`Level: ${level.get()}%`}</m.Span>
     *          <m.Menu open={isOpen} anchor={button} items={[
     *              { label: 'Fill', shortcut: 'Ctrl+F', run: () => level.set(100) },
     *              { label: 'Set level', submenu: [{ label: '25%', run: () => level.set(25) },
     *                                              { label: '50%', run: () => level.set(50) }] },
     *              { label: 'Locked', checked: isLocked },
     *              '-',
     *              { label: 'Remove', icon: <m.Icon icon={Delete}/>, disabled: isLocked.get() },
     *          ]}/>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Menu(props: MenuProps): ReactNode;
    /** A button that opens a menu under it.
     *  @example
     *  ```tsx demo
     *  const state = useHeldState('idle');
     *  return (
     *      <c.FlexRow>
     *          <m.MenuButton primary tooltip="Controls the pump" items={[
     *              { label: 'Fill', shortcut: 'Ctrl+F', run: () => state.set('filling') },
     *              { label: 'Empty', run: () => state.set('emptying') },
     *              '-',
     *              { label: 'Stop', disabled: state.get() === 'idle', run: () => state.set('idle') },
     *          ]}>Actions</m.MenuButton>
     *          <m.Span>{state.get()}</m.Span>
     *      </c.FlexRow>
     *  );
     *  ``` */
    MenuButton(props: MenuButtonProps): ReactNode;
    /** An area that opens a menu when the user right-clicks it.
     *  @example
     *  ```tsx demo
     *  const isLocked = useHeldState(false);
     *  return (
     *      <m.ContextMenu items={[{ label: 'Locked', checked: isLocked }, '-',
     *                             { label: 'Unlock', disabled: !isLocked.get(), run: () => isLocked.set(false) }]}>
     *          <m.Span>{`Right-click me (${isLocked.get() ? 'locked' : 'unlocked'})`}</m.Span>
     *      </m.ContextMenu>
     *  );
     *  ``` */
    ContextMenu(props: ContextMenuProps): ReactNode;
    /** A row (or column) of tabs without their panels, for an app that shows those itself.
     *  @example
     *  ```tsx demo
     *  import Warning from '@loyc/hydral-icons/Warning';
     *
     *  const allTabs = [
     *      { id: 'level', label: 'Level' },
     *      { id: 'alarms', label: 'Alarms', icon: <m.Icon icon={Warning}/>, closable: true },
     *  ];
     *  const selected = useHeldState('level'), tabs = useHeldState(allTabs);
     *  const close = (id: string) => tabs.set(tabs.get().filter(tab => tab.id !== id));
     *  return (
     *      <c.FlexCol gap={24}>
     *          <m.TabStrip selected={selected} tabs={tabs.get()} onClose={close}/>
     *          <m.TabStrip selected={selected} tabs={tabs.get()} vertical style={{ alignSelf: 'flex-start' }}
     *                      aria-label="Pages" onClose={close}
     *                      atEnd={<m.Button onClick={() => tabs.set(allTabs)}>Reopen</m.Button>}/>
     *          <m.Span>{`Selected: ${selected.get()}`}</m.Span>
     *      </c.FlexCol>
     *  );
     *  ``` */
    TabStrip(props: TabStripProps): ReactNode;

    /** A handle that changes numbers as the user drags it, such as the position of something.
     *  @example
     *  ```tsx demo
     *  const x = useHeldState(20), y = useHeldState(10);
     *  return (
     *      <c.FlexCol style={{ height: 120 }}>
     *          <m.Span>{`x = ${x.get()}, y = ${y.get()}`}</m.Span>
     *          <m.Draggable xValue={x} yValue={y} keyStep={10} aria-label="Position" style={{
     *              width: 80, padding: 4, marginLeft: x.get(), marginTop: y.get(), backgroundColor: '#add8e6',
     *          }}>
     *              <m.Span style={{ color: 'black' }}>Drag me</m.Span>
     *          </m.Draggable>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Draggable(props: DraggableProps): ReactNode;
    /** A line between widgets, across a row or a column.
     *  @example
     *  ```tsx demo
     *  <c.FlexCol>
     *      <m.Span>Above</m.Span>
     *      <m.Separator/>
     *      <m.Span>Below</m.Span>
     *  </c.FlexCol>
     *  ``` */
    Separator(props: SeparatorProps): ReactNode;
    /** A horizontal scroll bar, usually an adornment of a `c.Scroller`, whose position it then shows.
     *  @example
     *  ```tsx demo
     *  const position = useHeldState(100);
     *  return (
     *      <c.FlexCol>
     *          <m.HScrollBar value={position} contentSize={1000} viewSize={300} style={{ width: 300 }}/>
     *          <m.Span>{`Scrolled ${Math.round(position.get())} pixels`}</m.Span>
     *      </c.FlexCol>
     *  );
     *  ``` */
    HScrollBar(props: ScrollBarProps): ReactNode;
    /** A vertical scroll bar, usually an adornment of a `c.Scroller`, whose position it then shows.
     *  @example
     *  ```tsx demo
     *  const position = useHeldState(20);
     *  return (
     *      <c.FlexRow>
     *          <m.VScrollBar value={position} contentSize={500} viewSize={100} style={{ height: 100 }}/>
     *          <m.Span>{`Scrolled ${Math.round(position.get())} pixels`}</m.Span>
     *      </c.FlexRow>
     *  );
     *  ``` */
    VScrollBar(props: ScrollBarProps): ReactNode;
}

/** The components and capabilities of a head, for `initUi()`. */
export interface Head {
    e?: Partial<Editors>;
    c?: Partial<Containers>;
    m?: Partial<MiscComponents>;
    s?: Partial<SvgImplementations>;
    /** Whether the head renders to the DOM, so that its `c.Html` renders HTML elements (see
     *  `isHtmlHead`). Leave it out in a set of add-on widgets or overrides. */
    rendersHtml?: boolean;
    /** Adds a theme for `installTheme()`, returning a function that removes the theme. */
    installTheme?(sheet: StyleSheet): () => void;
    /** Gets the clipboard for `useClipboard()`: a hook, since one terminal-head process serves many
     *  terminals, each with its own clipboard. */
    useClipboard?(): HeadClipboard;
    /** Prepares what the head's widgets need, such as a theme. `initUi` calls it. If it returns a
     *  function, `initUi` calls that when it replaces the head with another. */
    setUp?(): void | (() => void);
}

/** The clipboard of the user's machine, from `useClipboard()`. */
export interface HeadClipboard {
    /** Puts text on the clipboard where the platform allows it (browsers do only in response to a
     *  click or a key). It does not report success, since a terminal never says whether it took the
     *  text. */
    writeText(text: string): void;
    /** Gets the clipboard's text, or undefined where it cannot: where the platform, the terminal or
     *  the user refuses, or (in a terminal) when no answer comes soon. */
    readText(): Promise<string | undefined>;
    /** Puts a blob, such as a PNG image, on the clipboard; returns whether it could. Browsers accept
     *  few types besides `image/png`. Heads that never can, such as the terminal's, leave it out. */
    writeBlob?(blob: Blob): Promise<boolean>;
}

/** The registry entries that throw until something fills them (declared before the registries,
 *  which fill it). */
const stubs = new WeakSet<object>();

export const e: Editors = makeRegistry('e', ['TextBox', 'TextArea', 'NumberBox', 'Slider', 'Stepper', 'CheckBox',
                                             'Switch', 'RadioGroup', 'SegmentedControl', 'Select',
                                             'ListBox', 'ComboBox', 'ToggleButtons', 'CheckBoxGroup'],
                                       // Plain widgets
                                       ['DateBox', 'TimeBox', 'DateTimeBox', 'PresetColors', 'ColorWheel', 'ColorBar',
                                        'ColorChoice', 'ColorSelect']);
Object.assign(e, makeGenericEditors(e));
export const c: Containers = makeRegistry('c', ['FlexRow', 'FlexCol', 'Div', 'Grid', 'GridRow',
                                                'Popup', 'Modal', 'Tabs', 'TabPanels', 'ButtonBar',
                                                'SplitPane', 'Scroller', 'GroupBox', 'Expander', 'Html']);
export const m: MiscComponents = makeRegistry('m', [
    'Button', 'FieldEditorFrame', 'InfoTip', 'Span', 'Heading', 'Svg', 'StepperButtons', 'ProgressBar', 'Image', 'Link',
    'Icon', 'Menu', 'MenuButton', 'ContextMenu', 'TabStrip', 'Draggable', 'Separator', 'HScrollBar', 'VScrollBar',
]);

/** SVG children of `m.Svg`. Use these entries in JSX, as a head can supply a tag or a component. */
export const s: SvgElements = makeRegistry('s', [
    'G', 'Path', 'Circle', 'Rect', 'Ellipse', 'Line', 'Polyline', 'Polygon', 'Text', 'TSpan', 'TextPath', 'Image',
    'Defs', 'Symbol', 'Use', 'ClipPath', 'Mask', 'Pattern', 'LinearGradient', 'RadialGradient', 'Stop',
]);

const registries: Record<RegistryName, object> = { e, c, m, s };
type RegistryName = 'e' | 'c' | 'm' | 's';
const registryNames = ['e', 'c', 'm', 's'] as const;
/** What the registries hold apart from the widgets of heads: aliases, the widgets given to
 *  `setRegistryDefaults`, and for other names, functions that throw. */
const registryDefaults = { e: { ...e }, c: { ...c }, m: { ...m }, s: { ...s } };

let rendersHtml = false;
/** The `installTheme` of the installed head. */
let installHeadTheme: ((sheet: StyleSheet) => () => void) | undefined;
/** The `useClipboard` of the installed head. */
let useHeadClipboard = useNoClipboard;
/** Undoes the `setUp` of the installed head. */
let undoSetUp: ReturnType<NonNullable<Head['setUp']>>;
/** Undoes `globallyReplaceElementCreation` while it is on. */
let restoreElementCreation: (() => void) | undefined;
const noClipboard: HeadClipboard = { writeText() {}, readText: async () => undefined };

/** What `initUi` sets up. Each option left out stays as it was. */
export interface UiOptions {
    /** A head, or several to combine: heads and sets of add-on widgets or overrides such as
     *  `{ e: { TextBox: MyTextBox } }`, of which later ones take priority (see `composeHeads`).
     *  They replace everything that heads have put in the `e`, `c`, `m` and `s` registries before,
     *  but not the widgets that modules added with `setRegistryDefaults`. */
    heads?: Head | readonly Head[];
    /** The reactivity adapter, installed with `setReactivityAdapter`. */
    reactivity?: ReactivityAdapter;
    /** The user's language, installed with `setLanguage`. If the app never sets it, it is that of the
     *  browser (or outside a browser, of the OS or device), which widgets show their own phrases in
     *  if they have translations; so an app that shows only English should set it to 'en'. */
    language?: string;
    /** The app's translators, which `t` asks in order, replacing those installed before (see
     *  `setTranslators`). Translations of the widgets' own phrases need none. */
    translators?: readonly Translator[];
    /** `replaceElementCreation` (from `@loyc/hydral/jsx`; apps that leave this out do not bundle it)
     *  replaces React's `createElement`, `jsx`, `jsxs` and `jsxDEV`, for the whole app, with
     *  functions that turn the lowercase tags of `@loyc/hydral/jsx` (`<b>`, `<div>`, `<br/>`...)
     *  into widgets, so that HTML-like elements work in heads that cannot render HTML even where
     *  libraries create them; false puts React's functions back. Only for heads that do not render
     *  HTML: `initUi` rejects an HTML head while this is enabled (see `isHtmlHead`). Unlike
     *  `@loyc/hydral/jsx`, it leaves unsupported props unchecked, even in development builds.
     *  Pitfalls:
     *
     *  1. Code that inspects elements, such as a library that checks `element.type === 'b'`,
     *     sees widgets instead of tags.
     *  2. It is for apps whose UI is made of these widgets: in the HTML head, it would turn the
     *     `<div>`s of other components into `c.Div`s. It also breaks React Native for Web, whose
     *     `View` renders a `<div>`.
     *  3. It reaches calls through React's CommonJS exports and default imports. Node ESM named
     *     imports, Babel wildcard imports, destructuring and some bundlers copy the functions:
     *     copies made before `initUi` keep the originals; copies made while enabled stay wrapped
     *     after disabling. Read-only exports make `initUi` throw. Separate copies of React or
     *     its JSX runtime are unaffected.
     *  4. Elements created before `initUi` runs, such as JSX at the top level of a module, keep
     *     their tags.
     *  5. Every element of the app costs a type check, and each tag (including React Native's
     *     host components, such as `'RCTView'`) a `Map` lookup.
     *  6. React DevTools show the widgets instead of the tags.
     *  7. Tests that turn it on must turn it off (`false`) afterwards, since React's module is
     *     shared by the tests that run after them.
     *  8. Only the tags of `JSX.IntrinsicElements` become widgets. Other HTML tags still cannot
     *     render in a native head, and widgets do not reproduce DOM refs or every HTML prop,
     *     style or event behavior. Unsupported props are passed through, not removed. */
    globallyReplaceElementCreation?: (() => () => void) | false;
}

/** Combines heads without installing them. Later widgets and capabilities take priority.
 *  Installing the result runs each setup in order, after all the widgets are in place.
 *  @example
 *      const companyHead = composeHeads(htmlHead, { m: { Button: CompanyButton } });
 *      initUi({ heads: companyHead });
 */
export function composeHeads(...heads: Head[]): Head {
    const result: Head & Required<Pick<Head, 'e' | 'c' | 'm' | 's'>> = {
        e: {}, c: {}, m: {}, s: {},
        setUp() {
            const undos = heads.map(head => head.setUp?.());
            return () => undos.reverse().forEach(undo => undo?.());
        },
    };
    for (const head of heads) {
        for (const key of registryNames)
            Object.assign(result[key], head[key]);
        result.rendersHtml = head.rendersHtml ?? result.rendersHtml;
        result.installTheme = head.installTheme ?? result.installTheme;
        result.useClipboard = head.useClipboard ?? result.useClipboard;
    }
    return result;
}

/** Sets up the widgets: puts the widgets of heads in the registries and installs a reactivity
 *  adapter, the user's language and translators. For example,
 *
 *      initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter, language,
 *               translators: [makeTranslator(appTranslations)] })
 *
 *  Call it once at startup, before rendering; call it again to change options. Installing an
 *  adapter after `reactive()` widgets have rendered replaces their components and resets the state
 *  of their subtrees. Installing translators later re-renders nothing: widgets that have rendered
 *  keep their text until they re-render. Do not destructure a registry (e.g.
 *  `const { TextBox } = e`) before `initUi()` runs, or you will capture the throwing stubs. */
export function initUi(options: UiOptions): void {
    const head = options.heads && composeHeads(registryDefaults, ...[options.heads].flat());
    const nextRendersHtml = head ? !!head.rendersHtml : rendersHtml;
    const replaceElementCreation = options.globallyReplaceElementCreation;
    if ((replaceElementCreation ?? restoreElementCreation) && nextRendersHtml)
        throw new Error('globallyReplaceElementCreation is only for heads that do not render HTML');
    if (replaceElementCreation !== undefined) {
        restoreElementCreation?.();
        restoreElementCreation = undefined;
        if (replaceElementCreation)
            restoreElementCreation = replaceElementCreation();
    }
    if (head) {
        for (const key of registryNames)
            replaceEntries(registries[key], head[key]!);
        rendersHtml = nextRendersHtml;
        installHeadTheme = head.installTheme;
        useHeadClipboard = head.useClipboard ?? useNoClipboard;
        undoSetUp?.();
        undoSetUp = head.setUp?.();
    }
    if (options.reactivity)
        setReactivityAdapter(options.reactivity);
    if (options.language !== undefined)
        setLanguage(options.language);
    if (options.translators)
        setTranslators(...options.translators);
}

/** Adds default widgets, such as the plain widgets that work in every head, to the registries: each
 *  where no earlier default has the name. The widgets of the head given to `initUi`, before or
 *  after, take priority, and replacing the head does not remove the defaults. So a library's module
 *  can call this when it is imported, as those of the plain widgets do. */
export function setRegistryDefaults(defaults: Pick<Head, RegistryName>): void {
    for (const key of registryNames) {
        for (const [name, widget] of Object.entries(defaults[key] ?? {})) {
            const earlier = Reflect.get(registryDefaults[key], name);
            if (earlier === undefined || stubs.has(earlier)) {
                Reflect.set(registryDefaults[key], name, widget);
                if (Reflect.get(registries[key], name) === earlier)
                    Reflect.set(registries[key], name, widget);
            }
        }
    }
}

function useNoClipboard(): HeadClipboard {
    return noClipboard;
}

function replaceEntries(registry: object, entries: object): void {
    for (const name of Object.keys(registry)) {
        if (!(name in entries))
            Reflect.deleteProperty(registry, name);
    }
    Object.assign(registry, entries);
}

/** Makes a widget that loads its component with `load` (e.g. with `import()`, which lets bundlers
 *  put it in a chunk of its own) when it first renders, showing `fallback` until then. */
export function lazyWidget<F extends AnyComponent>(load: () => Promise<F>, fallback?: ReactNode): F {
    // Erase F's props only inside the wrapper; callers retain its generic component signature
    const Lazy = lazy(async () => {
        const component: AnyComponent = await load();
        return { default: component as (props: object) => ReactNode };
    });
    const widget = (props: never) => createElement(Suspense, { fallback }, createElement(Lazy, props));
    return widget as F;
}

/** Whether the installed head renders to the DOM, so that `c.Html` renders its children (see
 *  `Head.rendersHtml`). Head-neutral code can call it to skip work that only HTML needs. */
export function isHtmlHead(): boolean {
    return rendersHtml;
}

/** Adds a theme: a style sheet whose rules beat the default styles and those of earlier themes,
 *  regardless of specificity. Call it after `initUi`. Returns a function that removes the theme.
 *  Heads without CSS restyle a component when it next renders. (Each head also exports its own
 *  `installTheme`, for themes that suit one head.)
 *  @example
 *  ```ts
 *  const removeTheme = installTheme({ Button: { borderRadius: 6 } });
 *  ``` */
export function installTheme(sheet: StyleSheet): () => void {
    if (!installHeadTheme)
        throw new Error('installTheme is missing: call initUi({ heads }) with a head that supports themes');
    return installHeadTheme(sheet);
}

/** Gets the clipboard of the user's machine, as the head installed by `initUi` reaches it: the
 *  browser's in the HTML heads, the terminal's (OSC 52) in the terminal head, and in the React
 *  Native head, the clipboard module that the app gave it (see `setClipboardModule` there). Without
 *  a head that has one, writing does nothing and reading gets undefined. Like any hook, call it while
 *  a component renders; event handlers can then use the clipboard that it returned. */
export function useClipboard(): HeadClipboard {
    return useHeadClipboard();
}

/** Makes a registry whose entries throw until a head is installed, or for `plainNames`, until
 *  their modules (`@loyc/hydral/react/dateBox` for DateBox) are imported. `plainNames` are not
 *  keys of R unless their modules are in the TypeScript program. */
function makeRegistry<R>(registryName: string, names: ReadonlyArray<keyof R & string>,
                         plainNames: readonly string[] = []): R {
    const entries: Partial<Record<string, () => never>> = {};
    for (const name of [...names, ...plainNames]) {
        const isPlain = plainNames.includes(name);
        const stub = () => {
            throw new Error(`${registryName}.${name} is missing: ` + (isPlain
                ? `import '@loyc/hydral/react/${name[0].toLowerCase() + name.slice(1)}' (or '@loyc/hydral/react/plain')`
                : 'call initUi({ heads }) with a head such as htmlHead'));
        };
        stubs.add(stub);
        entries[name] = stub;
    }
    return entries as R;
}
