import { createElement, lazy, Suspense, type ReactNode } from 'react';

import type { StyleSheet } from '../css/types.js';
import { setLanguage, setTranslators, type Translator } from '../translation.js';
import { makeEditorAliases, type GenericEditors } from './aliases.js';
import { installReactivityAdapter, type ReactivityAdapter } from '../reactivity.js';
import type { AnyComponent } from './reactivity.js';

import type {
    CheckBoxProps, FullButtonBarProps, FullButtonProps, FullContextMenuProps, FullFieldFrameProps, FullFlexProps,
    FullDivProps, FullHeadingProps, FullHtmlProps, FullImageProps, FullInfoTipProps, FullLinkProps, FullMenuButtonProps,
    FullIconProps, FullSpanProps, FullMenuProps, FullModalProps, FullPopupProps, FullProgressBarProps,
    FullStepperButtonsProps, FullTabPanelsProps, FullTabsProps, FullTabStripProps, NumberBoxProps, StepperProps,
    RadioGroupProps, SegmentedControlProps, SelectProps, SliderProps, SwitchProps, TextAreaProps, TextBoxProps,
    CheckBoxGroupProps, ComboBoxProps, ListBoxProps, ToggleButtonsProps,
} from './contracts.js';
import type {
    FullDraggableProps, FullExpanderProps, FullGridProps, FullGridRowProps, FullGroupBoxProps, FullScrollBarProps,
    FullScrollerProps, FullSeparatorProps, FullSplitPaneProps,
} from './layoutContracts.js';
import type { SvgElements, SvgImplementations, SvgProps } from './svg.js';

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
     *  const name = useHeldState('Tank 7');
     *  return <e.TextBox label="Name" value={name} placeholder="Name of the tank"/>;
     *  ``` */
    TextBox<T = string>(props: TextBoxProps<T>): ReactNode;
    /** A text box of several lines.
     *  @example
     *  ```tsx demo
     *  const notes = useHeldState('Cleaned in May.\nInspect the valve.');
     *  return <e.TextArea label="Notes" value={notes}/>;
     *  ``` */
    TextArea<T = string>(props: TextAreaProps<T>): ReactNode;
    /** A text box for a number, with an optional unit. `value` stays in the base unit (cubic meters
     *  below) whatever unit the user sees and types.
     *  @example
     *  ```tsx demo
     *  import { Unit } from '@loyc/hydral';
     *
     *  const volume = useHeldState(1.5);
     *  return <e.NumberBox label="Volume" value={volume} unit={new Unit('L', 1000)} min={0} step={0.1}/>;
     *  ``` */
    NumberBox<T extends number | undefined = number>(props: NumberBoxProps<T>): ReactNode;
    /** A slider that edits a number between `min` and `max`. With `blank`, a × after the value clears it.
     *  @example
     *  ```tsx demo
     *  const level = useHeldState(40);
     *  return <e.Slider label="Level" value={level} min={0} max={100} unit="%"/>;
     *  ```
     *  @example
     *  ```tsx demo
     *  const limit = useHeldState<number | undefined>(40);
     *  return <e.Slider label="Limit" value={limit} unit="%" blank={undefined}/>;
     *  ``` */
    Slider<T extends number | undefined = number>(props: SliderProps<T>): ReactNode;
    /** The value of a number holder, after buttons that step it (see `Stepper` in this package,
     *  which heads install). With `blank`, a × after the value clears it.
     *  @example
     *  ```tsx demo
     *  const copies = useHeldState(1);
     *  return <e.Stepper label="Copies" value={copies} min={1} max={9}/>;
     *  ``` */
    Stepper<T extends number | undefined = number>(props: StepperProps<T>): ReactNode;
    /** A box that is checked while its holder holds true.
     *  @example
     *  ```tsx demo
     *  const alarms = useHeldState(true);
     *  return <e.CheckBox label="Alarms" value={alarms}/>;
     *  ``` */
    CheckBox(props: CheckBoxProps): ReactNode;
    /** An on/off switch, which edits a boolean as a CheckBox does.
     *  @example
     *  ```tsx demo
     *  const pump = useHeldState(false);
     *  return <e.Switch label="Pump" value={pump}/>;
     *  ``` */
    Switch(props: SwitchProps): ReactNode;
    /** A radio button for each option, to choose one of.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere');
     *  return <e.RadioGroup label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>;
     *  ``` */
    RadioGroup<T>(props: RadioGroupProps<T>): ReactNode;
    /** Joined buttons, one for each option, to choose one of.
     *  @example
     *  ```tsx demo
     *  const size = useHeldState('M');
     *  return <e.SegmentedControl label="Size" value={size} list={['S', 'M', 'L']}/>;
     *  ``` */
    SegmentedControl<T>(props: SegmentedControlProps<T>): ReactNode;
    /** A drop-down list of options to choose one of.
     *  @example
     *  ```tsx demo
     *  const shape = useHeldState('sphere');
     *  return <e.Select label="Shape" value={shape} list={['cylinder', 'sphere', 'box']}/>;
     *  ``` */
    Select<T>(props: SelectProps<T>): ReactNode;

    /** A list of options, always visible. Give it `value` to choose one option, `selection` to choose
     *  any number of them, or neither just to show them.
     *  @example
     *  ```tsx demo
     *  const planet = useHeldState('Earth');
     *  return <e.ListBox label="Planet" value={planet} list={['Mercury', 'Venus', 'Earth', 'Mars']}/>;
     *  ``` */
    ListBox<T>(props: ListBoxProps<T>): ReactNode;
    /** A text box whose options are suggestions, listed while they match the text.
     *  @example
     *  ```tsx demo
     *  const fruit = useHeldState('');
     *  return <e.ComboBox label="Fruit" value={fruit} list={['Apple', 'Apricot', 'Banana', 'Cherry']}/>;
     *  ``` */
    ComboBox<T = string>(props: ComboBoxProps<T>): ReactNode;
    /** Joined push buttons, of which any number can be pressed.
     *  @example
     *  ```tsx demo
     *  const styles = useHeldState(['Bold']);
     *  return <e.ToggleButtons label="Style" value={styles} list={['Bold', 'Italic', 'Underline']}/>;
     *  ``` */
    ToggleButtons<T>(props: ToggleButtonsProps<T>): ReactNode;
    /** A CheckBox for each option, of which any number can be checked.
     *  @example
     *  ```tsx demo
     *  const days = useHeldState(['Monday']);
     *  return <e.CheckBoxGroup label="Days" value={days} list={['Monday', 'Tuesday', 'Wednesday']}/>;
     *  ``` */
    CheckBoxGroup<T>(props: CheckBoxGroupProps<T>): ReactNode;
}

/** Widgets that contain and arrange other widgets. */
export interface Containers {
    /** Widgets side by side, with a gap between them.
     *  @example
     *  ```tsx demo
     *  <c.FlexRow gap={12}>
     *      <m.Button>Back</m.Button>
     *      <m.Button>Next</m.Button>
     *  </c.FlexRow>
     *  ``` */
    FlexRow(props: FullFlexProps): ReactNode;
    /** Widgets below each other, with a gap between them.
     *  @example
     *  ```tsx demo
     *  <c.FlexCol gap={12}>
     *      <m.Span>First</m.Span>
     *      <m.Span>Second</m.Span>
     *  </c.FlexCol>
     *  ``` */
    FlexCol(props: FullFlexProps): ReactNode;
    /** A container with `display: block`: inline children (text, `m.Span`s) flow in paragraphs
     *  and block children stack, as in an HTML `<div>`.
     *  @example
     *  ```tsx demo
     *  <c.Div>
     *      The tank is <m.Span style={{ fontWeight: 'bold' }}>almost full</m.Span>, so close the valve.
     *  </c.Div>
     *  ``` */
    Div(props: FullDivProps): ReactNode;
    /** Cells in columns, as in a CSS grid, standing in for HTML's `<table>` (see `GridProps`).
     *  @example
     *  ```tsx demo
     *  <c.Grid columns="auto 1fr" style={{ gap: 10 }}>
     *      <m.Span>Tank 7</m.Span> <m.Span>1500 L</m.Span>
     *      <m.Span>Tank 8</m.Span> <m.Span>320 L</m.Span>
     *  </c.Grid>
     *  ``` */
    Grid(props: FullGridProps): ReactNode;
    /** A row of a Grid, whose children are its cells.
     *  @example
     *  ```tsx demo
     *  <c.Grid columns="100px 1fr">
     *      <c.GridRow style={{ fontWeight: 'bold' }}><m.Span>Tank</m.Span><m.Span>Volume</m.Span></c.GridRow>
     *      <c.GridRow><m.Span>Tank 7</m.Span><m.Span>1500 L</m.Span></c.GridRow>
     *  </c.Grid>
     *  ``` */
    GridRow(props: FullGridRowProps): ReactNode;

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
     *          <c.Popup open={isOpen} anchor={button}><m.Span>Press Escape to close this.</m.Span></c.Popup>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Popup(props: FullPopupProps): ReactNode;
    /** A dialog that blocks the rest of the page while it is open.
     *  @example
     *  ```tsx demo
     *  const isOpen = useHeldState(false);
     *  return (
     *      <c.FlexRow>
     *          <m.Button onClick={() => isOpen.set(true)}>Empty the tank...</m.Button>
     *          <c.Modal open={isOpen} title="Empty the tank?"
     *                   buttons={[{ label: 'Empty', primary: true }, { label: 'Cancel' }]}>
     *              <m.Span>This takes about an hour.</m.Span>
     *          </c.Modal>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Modal(props: FullModalProps): ReactNode;
    /** A TabStrip (`m.TabStrip`) and the TabPanels of its tabs.
     *  @example
     *  ```tsx demo
     *  const selected = useHeldState('level');
     *  return (
     *      <c.Tabs selected={selected} tabs={[
     *          { id: 'level', label: 'Level', content: <m.Span>1500 L</m.Span> },
     *          { id: 'alarms', label: 'Alarms', content: <m.Span>No alarms</m.Span> },
     *      ]}/>
     *  );
     *  ```
     *  @example `atEnd` puts widgets in the room beside the tabs
     *  ```tsx demo
     *  const selected = useHeldState('level');
     *  const showAlarms = () => selected.set('alarms');
     *  return (
     *      <c.Tabs selected={selected} tabs={[
     *          { id: 'level', label: 'Level', content: <m.Span>1500 L</m.Span> },
     *          { id: 'alarms', label: 'Alarms', content: <m.Span>No alarms</m.Span> },
     *      ]} atEnd={<m.Button onClick={showAlarms}>Show alarms</m.Button>}/>
     *  );
     *  ``` */
    Tabs(props: FullTabsProps): ReactNode;
    /** The panels of tabs, which show the selected tab's `content`. `c.Tabs` has them; use them
     *  alone to choose the tab with another widget.
     *  @example
     *  ```tsx demo
     *  const selected = useHeldState('level');
     *  return (
     *      <c.FlexCol>
     *          <e.SegmentedControl label="Show" value={selected} list={['level', 'alarms']}/>
     *          <c.TabPanels selected={selected} tabs={[
     *              { id: 'level', label: 'Level', content: <m.Span>1500 L</m.Span> },
     *              { id: 'alarms', label: 'Alarms', content: <m.Span>No alarms</m.Span> },
     *          ]}/>
     *      </c.FlexCol>
     *  );
     *  ``` */
    TabPanels(props: FullTabPanelsProps): ReactNode;
    /** A row (or column) of joined buttons, each of which does something.
     *  @example
     *  ```tsx demo
     *  <c.ButtonBar>
     *      <m.Button>Cut</m.Button>
     *      <m.Button>Copy</m.Button>
     *      <m.Button>Paste</m.Button>
     *  </c.ButtonBar>
     *  ``` */
    ButtonBar(props: FullButtonBarProps): ReactNode;

    /** Two panes with a separator between them, which the user drags to resize them.
     *  @example
     *  ```tsx demo
     *  <c.SplitPane left={{ size: 120, minSize: 60 }} style={{ height: 80 }}>
     *      <m.Span>Tanks</m.Span>
     *      <m.Span>Details</m.Span>
     *  </c.SplitPane>
     *  ``` */
    SplitPane(props: FullSplitPaneProps): ReactNode;
    /** A scrolling area with adornments over its edges.
     *  @example
     *  ```tsx demo
     *  <c.Scroller style={{ height: 100 }}>
     *      <c.FlexCol>
     *          {Array.from({ length: 20 }, (_, i) => <m.Span key={i}>{`Tank ${i + 1}`}</m.Span>)}
     *      </c.FlexCol>
     *  </c.Scroller>
     *  ``` */
    Scroller(props: FullScrollerProps): ReactNode;
    /** A frame around widgets, with a title in its top edge.
     *  @example
     *  ```tsx demo
     *  const alarms = useHeldState(true);
     *  return (
     *      <c.GroupBox title="Safety">
     *          <e.CheckBox label="Alarms" value={alarms}/>
     *      </c.GroupBox>
     *  );
     *  ``` */
    GroupBox(props: FullGroupBoxProps): ReactNode;
    /** A header that the user clicks to show or hide the widgets under it.
     *  @example
     *  ```tsx demo
     *  <c.Expander title="Details">
     *      <m.Span>Built in 1998</m.Span>
     *  </c.Expander>
     *  ``` */
    Expander(props: FullExpanderProps): ReactNode;

    /** The escape hatch to HTML features outside the widgets, such as floats, iframes, terminals
     *  and DOM refs: renders its `children` in heads that render to the DOM (see `isHtmlHead`),
     *  and its `fallback` in others.
     *  @example
     *  ```tsx demo
     *  <c.Html fallback={<m.Span>This head cannot show HTML.</m.Span>}>
     *      <kbd>Ctrl</kbd> + <kbd>S</kbd>
     *  </c.Html>
     *  ``` */
    Html(props: FullHtmlProps): ReactNode;
}

/** Other widgets. */
export interface MiscComponents {
    /** A button that calls `onClick`.
     *  @example
     *  ```tsx demo
     *  const clicks = useHeldState(0);
     *  return <m.Button onClick={() => clicks.set(clicks.get() + 1)}>{`Clicked ${clicks.get()} times`}</m.Button>;
     *  ``` */
    Button(props: FullButtonProps): ReactNode;
    /** The frame around an editor's control: its label, adornments, InfoTip and message.
     *  @example
     *  ```tsx demo
     *  <m.Field type="Status" label="Status" tooltip="Updated every minute">
     *      <m.Span>Filling</m.Span>
     *  </m.Field>
     *  ``` */
    Field(props: FullFieldFrameProps): ReactNode;
    /** An icon that shows its children in a bubble while the user points at it.
     *  @example
     *  ```tsx demo
     *  <c.FlexRow>
     *      <m.Span>Volume</m.Span>
     *      <m.InfoTip>Measured at 15 °C</m.InfoTip>
     *  </c.FlexRow>
     *  ``` */
    InfoTip(props: FullInfoTipProps): ReactNode;
    /** A run of text; use it instead of HTML elements such as `<span>` (see `SpanProps`).
     *  @example
     *  ```tsx demo
     *  <m.Span style={{ color: '#f00' }}>Overflow!</m.Span>
     *  ``` */
    Span(props: FullSpanProps): ReactNode;
    /** The heading of a section, like HTML's `<h1>`...`<h6>` (see `HeadingProps`).
     *  @example
     *  ```tsx demo
     *  <m.Heading level={3}>Tank 7</m.Heading>
     *  ``` */
    Heading(props: FullHeadingProps): ReactNode;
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
    StepperButtons(props: FullStepperButtonsProps): ReactNode;
    /** A bar that fills as a task progresses, like HTML's `<progress>` (see `ProgressBarProps`).
     *  @example
     *  ```tsx demo
     *  <m.ProgressBar value={0.4} aria-label="Filling"/>
     *  ``` */
    ProgressBar(props: FullProgressBarProps): ReactNode;
    /** A picture from a URL, like HTML's `<img>` (see `ImageProps`).
     *  @example
     *  ```tsx demo
     *  <m.Image src="/favicon.svg" alt="Hydral's logo" style={{ width: 64, height: 64 }}/>
     *  ``` */
    Image(props: FullImageProps): ReactNode;
    /** Content that opens a URL when clicked, like HTML's `<a href>` (see `LinkProps`).
     *  @example
     *  ```tsx demo
     *  <m.Link href="https://github.com/loycnet/hydral" newTab>Hydral on GitHub</m.Link>
     *  ``` */
    Link(props: FullLinkProps): ReactNode;
    /** A small picture in the color of the text, such as a Material icon (see `IconProps`).
     *  @example
     *  ```tsx demo
     *  import CheckCircle from '@loyc/hydral-icons/CheckCircle';
     *
     *  return <m.Icon icon={CheckCircle} size={32} aria-label="Done"/>;
     *  ``` */
    Icon(props: FullIconProps): ReactNode;

    /** A popup menu, whose items can have submenus. `m.MenuButton` and `m.ContextMenu` open one for
     *  you.
     *  @example
     *  ```tsx demo
     *  import type { Measurable } from '@loyc/hydral/react';
     *  import { useRef } from 'react';
     *
     *  const isOpen = useHeldState(false);
     *  const button = useRef<Measurable>(null);
     *  return (
     *      <c.FlexRow>
     *          <m.Button ref={button} onClick={() => isOpen.set(true)}>Actions</m.Button>
     *          <m.Menu open={isOpen} anchor={button}
     *                  items={[{ label: 'Fill' }, { label: 'Empty' }, '-', { label: 'Remove', disabled: true }]}/>
     *      </c.FlexRow>
     *  );
     *  ``` */
    Menu(props: FullMenuProps): ReactNode;
    /** A button that opens a menu under it.
     *  @example
     *  ```tsx demo
     *  const state = useHeldState('idle');
     *  return (
     *      <c.FlexRow>
     *          <m.MenuButton items={[{ label: 'Fill', run: () => state.set('filling') },
     *                                { label: 'Empty', run: () => state.set('emptying') }]}>Actions</m.MenuButton>
     *          <m.Span>{state.get()}</m.Span>
     *      </c.FlexRow>
     *  );
     *  ``` */
    MenuButton(props: FullMenuButtonProps): ReactNode;
    /** An area that opens a menu when the user right-clicks it.
     *  @example
     *  ```tsx demo
     *  <m.ContextMenu items={[{ label: 'Rename' }, { label: 'Remove' }]}>
     *      <m.Span>Right-click me</m.Span>
     *  </m.ContextMenu>
     *  ``` */
    ContextMenu(props: FullContextMenuProps): ReactNode;
    /** A row (or column) of tabs without their panels, for an app that shows those itself.
     *  @example
     *  ```tsx demo
     *  const selected = useHeldState('level');
     *  return (
     *      <c.FlexCol>
     *          <m.TabStrip selected={selected} tabs={[
     *              { id: 'level', label: 'Level' }, { id: 'alarms', label: 'Alarms' },
     *          ]}/>
     *          <m.Span>{`Selected: ${selected.get()}`}</m.Span>
     *      </c.FlexCol>
     *  );
     *  ``` */
    TabStrip(props: FullTabStripProps): ReactNode;

    /** A handle that changes numbers as the user drags it, such as the position of something.
     *  @example
     *  ```tsx demo
     *  const x = useHeldState(20);
     *  return (
     *      <c.FlexCol>
     *          <m.Draggable xValue={x} keyStep={10} aria-label="Position"
     *                       style={{ width: 80, padding: 4, marginLeft: x.get(), backgroundColor: '#add8e6' }}>
     *              <m.Span style={{ color: 'black' }}>Drag me</m.Span>
     *          </m.Draggable>
     *          <m.Span>{`x = ${x.get()}`}</m.Span>
     *      </c.FlexCol>
     *  );
     *  ``` */
    Draggable(props: FullDraggableProps): ReactNode;
    /** A line between widgets, across a row or a column.
     *  @example
     *  ```tsx demo
     *  <c.FlexCol>
     *      <m.Span>Above</m.Span>
     *      <m.Separator/>
     *      <m.Span>Below</m.Span>
     *  </c.FlexCol>
     *  ``` */
    Separator(props: FullSeparatorProps): ReactNode;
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
    HScrollBar(props: FullScrollBarProps): ReactNode;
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
    VScrollBar(props: FullScrollBarProps): ReactNode;
    /** Adds a theme: a style sheet whose rules beat those of the head and of earlier themes,
     *  regardless of specificity. Not a widget; call it after `initUi`. Returns a function that
     *  removes the theme. Heads without CSS restyle a widget when it next renders. (Each head also
     *  exports its own `installTheme`, for themes that suit one head.)
     *  @example
     *  ```ts
     *  const removeTheme = m.installTheme({ Button: { borderRadius: 6 } });
     *  ``` */
    installTheme(sheet: StyleSheet): () => void;
}

/** The widgets of a head, for `initUi()`. */
export interface Head {
    e?: Partial<Editors>;
    c?: Partial<Containers>;
    m?: Partial<MiscComponents>;
    s?: Partial<SvgImplementations>;
    /** Whether the head renders to the DOM, so that its `c.Html` renders HTML elements (see
     *  `isHtmlHead`). Leave it out in a set of add-on widgets or overrides. */
    rendersHtml?: boolean;
    /** Gets the clipboard for `useClipboard()`: a hook, since one terminal-head process serves many
     *  terminals, each with its own clipboard. */
    useClipboard?(): TextClipboard;
    /** Prepares what the head's widgets need. `initUi` calls it. */
    setUp?(): void;
}

/** The text of the clipboard of the user's machine, from `useClipboard()`. */
export interface TextClipboard {
    /** Puts text on the clipboard where the platform allows it. It does not report success, since a
     *  terminal never says whether it took the text. */
    writeText(text: string): void;
    /** Gets the clipboard's text, or undefined where it cannot: where the platform, the terminal or
     *  the user refuses, or (in a terminal) when no answer comes soon. */
    readText(): Promise<string | undefined>;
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
Object.assign(e, makeEditorAliases(e));
export const c: Containers = makeRegistry('c', ['FlexRow', 'FlexCol', 'Div', 'Grid', 'GridRow',
                                                'Popup', 'Modal', 'Tabs', 'TabPanels', 'ButtonBar',
                                                'SplitPane', 'Scroller', 'GroupBox', 'Expander', 'Html']);
export const m: MiscComponents = makeRegistry('m', [
    'Button', 'Field', 'InfoTip', 'Span', 'Heading', 'Svg', 'StepperButtons', 'ProgressBar', 'Image', 'Link', 'Icon',
    'Menu', 'MenuButton', 'ContextMenu', 'TabStrip', 'Draggable', 'Separator', 'HScrollBar', 'VScrollBar',
    'installTheme',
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
/** The `useClipboard` of the installed head. */
let useHeadClipboard = useNoClipboard;
/** Undoes `globallyReplaceElementCreation` while it is on. */
let restoreElementCreation: (() => void) | undefined;
const noClipboard: TextClipboard = { writeText() {}, readText: async () => undefined };

/** What `initUi` sets up. Each setting left out stays as it was. */
export interface UiSettings {
    /** A head, or several to combine: heads and sets of add-on widgets or overrides such as
     *  `{ e: { TextBox: MyTextBox } }`, of which later ones take priority (see `composeHeads`).
     *  They replace everything that heads have put in the `e`, `c`, `m` and `s` registries before,
     *  but not the widgets that modules added with `setRegistryDefaults`. */
    heads?: Head | readonly Head[];
    /** The reactivity adapter, installed with `installReactivityAdapter`. */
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
            for (const head of heads)
                head.setUp?.();
        },
    };
    for (const head of heads) {
        for (const key of registryNames)
            Object.assign(result[key], head[key]);
        result.rendersHtml = head.rendersHtml ?? result.rendersHtml;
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
 *  Call it once at startup, before rendering; call it again to change settings. Installing an
 *  adapter after `reactive()` widgets have rendered replaces their components and resets the state
 *  of their subtrees. Installing translators later re-renders nothing: widgets that have rendered
 *  keep their text until they re-render. Do not destructure a registry (e.g.
 *  `const { TextBox } = e`) before `initUi()` runs, or you will capture the throwing stubs. */
export function initUi(settings: UiSettings): void {
    const head = settings.heads && composeHeads(registryDefaults, ...[settings.heads].flat());
    const nextRendersHtml = head ? !!head.rendersHtml : rendersHtml;
    const replaceElementCreation = settings.globallyReplaceElementCreation;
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
        useHeadClipboard = head.useClipboard ?? useNoClipboard;
        head.setUp?.();
    }
    if (settings.reactivity)
        installReactivityAdapter(settings.reactivity);
    if (settings.language !== undefined)
        setLanguage(settings.language);
    if (settings.translators)
        setTranslators(...settings.translators);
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

function useNoClipboard(): TextClipboard {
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

/** Gets the clipboard of the user's machine, as the head installed by `initUi` reaches it: the
 *  browser's in the HTML heads, the terminal's (OSC 52) in the terminal head, and in the React
 *  Native head, the clipboard module that the app gave it (see `setClipboardModule` there). Without
 *  a head that has one, writing does nothing and reading gets undefined. */
export function useClipboard(): TextClipboard {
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
