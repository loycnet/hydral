import type { AriaAttributes, AriaRole, FunctionComponent, ReactElement, ReactNode, Ref } from 'react';

import type { ColorChannel } from '../../all-purpose/colors.js';
import type { Measurable, PopupAnchor } from '../../all-purpose/geometry.js';
import type { StyleProperties } from '../../css/types.js';
import type { Codec, Holder, ReadOnlyHolder } from '../../holders/holders.js';
import type { Unit } from '../../all-purpose/units.js';
import type { Message } from '../../all-purpose/validation.js';
import type { ButtonColor } from '../../css/buttonColors.js';
import type { ElementEventProps } from '../all-purpose/events.js';

// Props of the components that every head provides. Editor props are defined by the type of data
// they edit, not by how they look, so that e.g. a Slider and a NumberBox take the same props.
// Each component's props also include an empty interface in `ComponentExtras`, which heads
// augment with head-specific props via `declare module '@loyc/hydral/react'`; see
// docs/design/widgets.md.

/** Empty interfaces augmented by heads (via `declare module '@loyc/hydral/react'`) to add
 *  head-specific props such as `htmlInput`, `muiButton`, `nativeView`, `tuiBox`, or `surface3d`
 *  to each component's props without colliding across heads. */
export namespace ComponentExtras {
    export interface TextBox {}
    export interface TextArea {}
    export interface NumberBox {}
    export interface Slider {}
    export interface Stepper {}
    export interface CheckBox {}
    export interface Switch {}
    export interface RadioGroup {}
    export interface SegmentedControl {}
    export interface Select {}
    export interface ListBox {}
    export interface ComboBox {}
    export interface ToggleButtons {}
    export interface CheckBoxGroup {}
    export interface DateBox {}
    export interface TimeBox {}
    export interface DateTimeBox {}
    export interface PresetColors {}
    export interface ColorWheel {}
    export interface ColorBar {}
    export interface ColorChoice {}
    export interface ColorSelect {}

    export interface Button {}
    export interface Flex {}
    export interface Div {}
    export interface InfoTip {}
    export interface FieldEditorFrame {}
    export interface Span {}
    export interface Heading {}
    export interface Html {}
    export interface StepperButtons {}
    export interface ProgressBar {}
    export interface Image {}
    export interface Link {}
    export interface Icon {}

    export interface Popup {}
    export interface Menu {}
    export interface MenuButton {}
    export interface ContextMenu {}
    export interface Modal {}
    export interface Tabs {}
    export interface TabStrip {}
    export interface TabPanels {}
    export interface ButtonBar {}

    export interface Draggable {}
    export interface SplitPane {}
    export interface Scroller {}
    export interface ScrollBar {}
    export interface GroupBox {}
    export interface Expander {}
    export interface Separator {}
    export interface Grid {}
    export interface GridRow {}
}

/** Where a field's label goes: before it, above it, inside its top border, or nowhere (in which
 *  case the label only names the control for screen readers). */
export type LabelPlacement = 'left' | 'top' | 'border' | 'none';

/** How a component shows its `tooltip`: in an InfoTip after the component, or as a plain `title`. */
export type TooltipMode = 'infotip' | 'title';

/** Props of every Hydral element. Its event handlers and `ElementAccessibilityProps` go on the
 *  element's root. */
export interface ElementProps extends ElementEventProps, ElementAccessibilityProps {
    /** Classes added to the element's root, after its default classes. */
    className?: string;
    /** More classes, after those of `className`, for code written as HTML (see `getClassNames`). */
    class?: string;
    /** The element's own style. Nested rules such as `'&:hover'` and `'& > label'` style its
     *  states and parts. */
    style?: StyleProperties;
    id?: string;
    /** Whether the terminal head's pointer mode, where the keyboard drives a pointer, stops at the
     *  element: by default it does if the element can take the focus, has pointer handlers
     *  (`onClick`, `onPointerEnter`...) or has pointer behavior that keys cannot do. Other heads
     *  ignore it. */
    pointerTarget?: boolean;
}

/** The ARIA attributes, `role` and `title` of an element's root, which each head passes on as far
 *  as its platform supports them (see `pickAccessibilityProps`). An editor's root is its frame
 *  (`m.FieldEditorFrame`), so these do not replace the name that its label gives its control. */
export interface ElementAccessibilityProps extends AriaAttributes {
    role?: AriaRole;
    /** Advisory text, such as a tooltip that the browser shows on hover. */
    title?: string;
}

/** ARIA attributes and `role` of a control inside a frame, such as those that `FieldPopupLogic`
 *  gives a text box with a popup. */
export type ControlAria = Omit<ElementAccessibilityProps, 'title'>;

/** Props of every editor: a component that shows and changes a value in a holder inside a
 *  `FieldEditorFrame`. */
export interface EditorProps<T, TSet extends T = T> extends ElementProps {
    /** The value. The editor is read-only if the holder has no `set` function. */
    value: ReadOnlyHolder<T, TSet>;
    label?: ReactNode;
    tooltip?: ReactNode;
    /** Adornments shown inside the control's frame, before and after the control. */
    atStart?: ReactNode;
    atEnd?: ReactNode;
    /** Overrides `LabelPlacementContext`. */
    labelPlacement?: LabelPlacement;
    /** Overrides `TooltipModeContext`. */
    tooltipMode?: TooltipMode;
    /** Messages to show besides those that `IssuesContext` has for the holder's name. */
    messages?: readonly Message[];
    /** Overrides `ReadOnlyContext`. */
    readOnly?: boolean;
    disabled?: boolean;
    autoFocus?: boolean;
    /** Called with each value that the user gives the editor, including values not confirmed yet,
     *  as while dragging a slider's thumb, typing or highlighting an option. `isBeingSet` is true
     *  when the editor is about to store the value with `value.set`. With `preview`, an editor
     *  stores such a value only when the user confirms it (by releasing the thumb, leaving the
     *  text box or pressing Enter, choosing the option), and cancelling (as with Escape) calls
     *  `preview` with the stored value. `p` is the editor's props, for a handler shared by several
     *  editors. */
    preview?(value: T, isBeingSet: boolean, p: EditorProps<T, TSet>): void;
}

/** Shared props of editors where the user types text that is parsed into a value of type `T`
 *  (such as `TextBox`, `NumberBox`, `DateBox`, `TimeBox`, `DateTimeBox`). */
export interface TextEntryProps<T> {
    /** Compares stored values to detect external edits. Defaults to `Object.is`, or in date and
     *  time editors, to comparing the times that the values stand for (through the `codec`, if
     *  any). Supply this for other holders that construct a new object on every read. */
    equals?(a: T, b: T): boolean;
    placeholder?: string;
    /** Keeps unparseable text and its error after the editor loses focus, instead of reverting. */
    keepBadText?: boolean;
    /** With `keepBadText`, shows errors while typing rather than after the editor loses focus. */
    showErrorEarly?: boolean;
}

/** Props of text-entry editors that accept custom `parse` and `stringify` conversions. */
export interface ParsedTextEntryProps<T> extends TextEntryProps<T> {
    /** Parses text or returns or throws an Error. Required unless `T` accepts every string. */
    parse?(text: string, oldValue: T): T | Error;
    /** Converts a value to text; the default is `String(value)`. */
    stringify?(value: T): string;
}

/** Props of editors that edit a value as text. */
export type StringEditorProps<T = string> = EditorProps<T> & ParsedTextEntryProps<T> &
    (Required<Pick<ParsedTextEntryProps<T>, 'parse'>> | (string extends T ? {} : never));

/** Limits and step for `NumberEditorProps.displayRange`, in the units shown to the user rather
 *  than the holder's base units. */
export interface NumberRange {
    min?: number;
    max?: number;
    step?: number;
}

/** Props of editors of numbers. `min`, `max` and `step` are in the holder's base units; use
 *  `displayRange` to specify them in the units shown to the user instead. */
export interface NumberEditorProps<T extends number | undefined = number> extends EditorProps<T>, TextEntryProps<T> {
    min?: number;
    max?: number;
    /** The change made by arrow keys: by default, 1 in the units shown. Giving it (or
     *  `displayRange.step`) also shows buttons that step the value up and down. */
    step?: number;
    /** `min`, `max` and `step` in the units shown to the user (see `unit`). Each property
     *  overrides the corresponding base-unit prop when both are given. */
    displayRange?: NumberRange;
    /** Refuses numbers with a fractional part. */
    integer?: boolean;
    /** A `Unit` converts between the holder's units and the units shown; a string is only shown. */
    unit?: Unit | string;
    /** Hides the unit's text but keeps converting, e.g. when a unit picker beside the box shows
     *  the unit. */
    hideUnit?: boolean;
    /** Digits after the decimal point to round displayed numbers to; the unit's by default. */
    decimals?: number;
    /** The value stored when the user erases the text. Without it, an empty box is an error. A Slider
     *  or a Stepper has a × that stores it, as Delete and Backspace do. */
    blank?: T;
}

/** Props of editors of booleans. */
export interface BooleanEditorProps extends EditorProps<boolean> {
    /** Puts the label right after the box or switch, instead of where other editors' labels go
     *  (e.g. in the label column, when labels are on the left). */
    labelAfter?: boolean;
}

/** Props of editors that choose one of several options. */
export interface ChoiceEditorProps<T> extends EditorProps<T> {
    /** The options to choose from. */
    list: readonly T[];
    /** Shows an option; the default is `String(option)`. */
    getLabel?(option: T): ReactNode;
    /** Makes a key for an option, unique among the options; the default is its index. */
    getKey?(option: T, index: number): string;
    /** Compares two option values for equality; the default is `Object.is`. */
    equals?(a: T, b: T): boolean;
}

/** Base props of `m.Button` without `ComponentExtras.Button`, inherited by `MenuButtonProps` and
 *  `ModalButton`. */
interface ButtonBaseProps extends ElementProps {
    children?: ReactNode;
    disabled?: boolean;
    tooltip?: ReactNode;
    tooltipMode?: TooltipMode;
    /** Marks the button as the main one among several, such as OK in a dialog. It has the state
     *  `primary` and, unless `color` says otherwise, the `primary` colors. */
    primary?: boolean;
    /** The button's color set: a built-in one (`ButtonColor`) or one that a theme defines with
     *  `--h-btn-<name>` (see `getButtonColorProperties`). */
    color?: ButtonColor | (string & {});
    /** Focuses the button when it mounts, such as the default answer of a question. */
    autoFocus?: boolean;
    /** False keeps the button out of the Tab order, and keeps a press on it from taking the
     *  focus, as for the button that opens a field's popup, whose keys the field handles. */
    focusable?: boolean;
    /** Receives the button's element, which can measure itself, e.g. so that a `c.Popup` can
     *  appear under the button. */
    ref?: Ref<Measurable>;
}

/** Props of `m.Button`. */
export interface ButtonProps extends ButtonBaseProps, ComponentExtras.Button {}

/** Props of `c.Div`, a container whose children flow as in an HTML `<div>`
 *  (see docs/design/widgets.md). */
export interface DivProps extends ElementProps, ComponentExtras.Div {
    children?: ReactNode;
}

/** Base props of `c.FlexRow` and `c.FlexCol` without `ComponentExtras.Flex`, inherited by
 *  `GroupBoxProps` and `ExpanderProps`. */
export interface FlexBaseProps extends ElementProps {
    children?: ReactNode;
    /** Space between children: pixels, or CSS text such as `'1em'`. */
    gap?: number | string;
}

/** Props of `c.FlexRow` and `c.FlexCol`. */
export interface FlexProps extends FlexBaseProps, ComponentExtras.Flex {}

export interface InfoTipProps extends ElementProps, ComponentExtras.InfoTip {
    children: ReactNode;
    /** Replaces the ⓘ icon, e.g. with an error icon (an `m.Svg`, or text in an `m.Span`). */
    icon?: ReactNode;
    /** Names the icon for screen readers (default: "More information", translated). */
    iconLabel?: string;
}

/** Props of `m.Span`: a run of text, such as part of a label. Head-neutral code uses it instead of
 *  HTML elements such as `<span>` and `<b>`, which heads such as React Native's cannot render. */
export interface SpanProps extends ElementProps, ComponentExtras.Span {
    children?: ReactNode;
}

/** Props of `m.Heading`: the heading of a section, which head-neutral code uses instead of HTML's
 *  `<h1>`...`<h6>`. Heads give it the class `h<level>`, which `headingSheet` styles. */
export interface HeadingProps extends ElementProps, ComponentExtras.Heading {
    /** The heading's rank, as in `<h1>`...`<h6>`: 1 is the most important. */
    level: HeadingLevel;
    children?: ReactNode;
}

/** A section heading's rank, from the most important (1) to the least important (6). */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** Props of `m.ProgressBar`: a bar that fills as a task progresses, like HTML's `<progress>` with a
 *  `value`. Screen readers see a `progressbar` (see `getProgress`). */
export interface ProgressBarProps extends ElementProps, ComponentExtras.ProgressBar {
    /** How far the task has come, from 0 to `max`; values outside that range are clamped. */
    value: number;
    /** The `value` of a finished task (default: 1). */
    max?: number;
}

/** Props of `m.Image`: a picture from a URL, like HTML's `<img>`. Give it a size in its `style`,
 *  which React Native needs for a picture that it downloads. */
export interface ImageProps extends ElementProps, ComponentExtras.Image {
    src: string;
    /** Text that stands for the picture: for screen readers, and in heads that cannot show
     *  pictures. */
    alt?: string;
    /** How the picture fits the image's box (see `ImageFit`); `'fill'` by default. */
    fit?: ImageFit;
}

/** How a picture fits a box, as in CSS `object-fit`: `contain` shows it whole, as big as fits;
 *  `cover` covers the box, cutting off what does not fit; `fill` stretches it to the box; `none`
 *  keeps its size, centered. */
export type ImageFit = 'contain' | 'cover' | 'fill' | 'none';

/** Props of `m.Link`: content that opens a URL when clicked, like HTML's `<a href>`.
 *  `preventDefault()` in an `onClick` handler stops it from opening the URL. */
export interface LinkProps extends ElementProps, ComponentExtras.Link {
    href: string;
    children?: ReactNode;
    /** Opens the URL in a new tab or window, in heads that have tabs (HTML's `target="_blank"`). */
    newTab?: boolean;
}

/** Props of `m.Icon`: a small picture drawn in the color of the text around it, such as one of
 *  Google's Material icons from `@loyc/hydral-icons`. It is hidden from screen readers unless it
 *  has an `aria-label`, which makes it an image of that name (see `getIconAccessibility`). */
export interface IconProps extends ElementProps, ComponentExtras.Icon {
    icon: IconData;
    /** The width and height, in layout pixels or as a CSS length such as `'2em'`; by default the
     *  style sheet's (`iconSheet`), which is about a line of text. The terminal head ignores it. */
    size?: number | string;
}

/** An icon as SVG path data, as in the modules of `@loyc/hydral-icons`, such as
 *  `@loyc/hydral-icons/CheckCircle`. Renderers fill each layer's path with the nonzero rule. */
export interface IconData {
    /** Text, at most 2 terminal cells wide, that stands for the icon in a text terminal. */
    terminalText: string;
    /** An emoji that stands for the icon in a terminal that shows emoji. */
    terminalEmoji?: string;
    /** The paths to fill, bottom first (in SVG painting order). */
    layers: readonly IconLayer[];
    /** The SVG viewBox of the layers' paths: '0 0 24 24' when omitted. */
    viewBox?: string;
}

/** A path of an icon (see `IconData`). */
export interface IconLayer {
    /** SVG path data. */
    d: string;
    /** The fill color: the color of the text (CSS `currentColor`) when omitted. */
    color?: IconColor;
}

/** A color role or a CSS color. `'faint'` is the color of the text at reduced opacity, as in the
 *  secondary layer of a two-tone icon. */
export type IconColor = 'faint' | (string & {});

/** Props of `c.Html`, the escape hatch to HTML: heads that render to the DOM (see `isHtmlHead`)
 *  render its `children`, which may hold HTML elements such as `<iframe>` or `<div style={{ float:
 *  'right' }}>`, and other heads render its `fallback`. */
export interface HtmlProps extends ComponentExtras.Html {
    children?: ReactNode;
    /** What heads that cannot render HTML show instead of `children`. */
    fallback?: ReactNode;
}

/** Props of `m.FieldEditorFrame`, the frame that editors put around their controls. */
export interface FieldEditorFrameProps extends ElementProps,
    Pick<EditorProps<unknown>, 'label' | 'tooltip' | 'atStart' | 'atEnd' | 'labelPlacement' | 'tooltipMode'>,
    ComponentExtras.FieldEditorFrame {
    /** The editor's type, such as `'TextBox'`, for styling. */
    type: string;
    /** The `id` of the control, which the label refers to. */
    controlId?: string;
    /** The message to show, as chosen by `useField`. */
    message?: Message;
    /** States of the editor, such as `'invalid'` or `'read-only'`, for styling. */
    states?: readonly string[];
    /** The value as text, if the control does not show it, as in a Slider. It goes at the end of the
     *  label's line if the label is above the control (see `isValueByLabel`), or else after the
     *  control. */
    shownValue?: ReactNode;
    /** Arranges the control (`children`) and the `shownValue` in the frame, in place of the usual
     *  layout (see `SliderProps`). */
    render?(pieces: Omit<SliderPieces, 'fraction'>): ReactNode;
    children: ReactNode;
}

/** The pieces of a Slider, for its `render` prop. */
export interface SliderPieces {
    /** The track and the thumb. It grows to fill a row. */
    input: ReactNode;
    /** The value as text, and the × that clears it, if any. */
    value: ReactNode;
    /** Where the value is between `min` (0) and `max` (1), or undefined if it is blank: for drawing a
     *  slider of your own around or behind the `input`. */
    fraction: number | undefined;
}

/** A prop of the editors that show all their options at once. */
export interface ArrangedChoiceProps {
    /** Arranges the options, maybe among other content, in a column as wide as the control. The
     *  buttons of a SegmentedControl or ToggleButtons are then separate instead of joined. As in a
     *  Slider's `render`, it must not call hooks, and widgets or `@loyc/hydral/jsx` make it work in
     *  every head.
     *  @example
     *      <e.RadioGroup label="Plan" value={plan} list={plans}
     *                    render={({ options }) => <c.Grid columns="1fr 1fr">{options}</c.Grid>}/> */
    render?(pieces: ChoicePieces): ReactNode;
}

/** What `render` gets from an editor that shows all its options at once. */
export interface ChoicePieces {
    /** A radio button, check box or button with its label for each option in `list`, after one for
     *  "(None)", if any. Each handles clicks and keys wherever you put it. */
    options: readonly ReactElement[];
    /** Whether an option, by its index in `options`, is chosen: for drawing something around it. */
    isChosen(index: number): boolean;
}

export type TextBoxProps<T = string> = StringEditorProps<T> & ComponentExtras.TextBox & {
    /** ARIA attributes of the text control itself (not of the frame, as other props'), such as
     *  those that a `FieldPopupLogic` gives a text box with a popup. */
    controlAria?: ControlAria;
    /** Text shown after the box, such as a unit (`'kg'`), in a part named `unit`. */
    unit?: string;
    /** Hides the text as a password, showing a dot for each character. `true` also puts a button
     *  after the adornments at the end that shows and hides the text (see `usePasswordReveal`);
     *  `'alwaysHide'` keeps the text hidden. */
    isPassword?: boolean | 'alwaysHide';
};
export type TextAreaProps<T = string> = StringEditorProps<T> & ComponentExtras.TextArea;
export type NumberBoxProps<T extends number | undefined = number> = NumberEditorProps<T> & ComponentExtras.NumberBox;
export type SliderProps<T extends number | undefined = number> = NumberEditorProps<T> & ComponentExtras.Slider & {
    /** Arranges the slider's pieces, maybe among other content, in a row that takes the place of the
     *  control. The label and the message stay outside it. It must not call hooks. To work in every
     *  head, use widgets such as `m.Span` in it, or tags with `@loyc/hydral/jsx`.
     *  @example
     *      <e.Slider label="Volume" value={volume}
     *                render={({ input, value }) => <>{value}{input}<m.Icon icon={VolumeUp}/></>}/> */
    render?(pieces: SliderPieces): ReactNode;
};
export type StepperProps<T extends number | undefined = number> = NumberEditorProps<T> & ComponentExtras.Stepper & {
    /** Hides the value text. If falsy, the value is shown after the buttons. */
    hideValue?: boolean;
};
export type CheckBoxProps = BooleanEditorProps & ComponentExtras.CheckBox;
export type SwitchProps = BooleanEditorProps & ComponentExtras.Switch;
export type RadioGroupProps<T> = ChoiceEditorProps<T> & NoneOptionProps<T> & ArrangedChoiceProps
    & ComponentExtras.RadioGroup;
export type SegmentedControlProps<T> = ChoiceEditorProps<T> & NoneOptionProps<T> & ArrangedChoiceProps
    & ComponentExtras.SegmentedControl;
export type SelectProps<T> = ChoiceEditorProps<T> & NoneOptionProps<T> & ComponentExtras.Select & {
    /** Shows a search box above the options, which lists the options that match the text typed
     *  in it, best first. By default, a Select is searchable if it has more than 20 options. */
    searchable?: boolean;
};

/** Props of `m.StepperButtons`: a stepper split diagonally into an increase and a decrease
 *  button, which repeat faster and faster while held (see `StepperDrawing`). */
export interface StepperButtonsProps extends ElementProps, ComponentExtras.StepperButtons {
    /** Steps the value: up for a positive count, down for a negative one. `isHeld` is true for the
     *  steps of a button held down, which end with `onRelease`, and false for a key's step. */
    stepBy(steps: number, isHeld?: boolean): void;
    /** Called when the user releases a button that was held down. */
    onRelease?(): void;
    disabled?: boolean;
    /** Makes the buttons a control of their own: they take the focus, step with ArrowUp and
     *  ArrowDown, and are a spin button for screen readers (whose actions `increment` and
     *  `decrement` step it in React Native). Without it, they are hidden from screen readers, for
     *  an editor whose own control does all that, such as NumberBox's text box. */
    control?: StepperControl;
}

/** The name and value that `StepperButtons` tell screen readers, as a control of its own. */
export interface StepperControl {
    id?: string;
    label?: string;
    value?: number;
    min?: number;
    max?: number;
    /** The value as text, e.g. with its unit */
    valueText?: string;
    /** Focuses the control when it is first shown */
    autoFocus?: boolean;
}

// ---- Popups, menus, dialogs and tabs ----

interface PopupBaseProps extends ElementProps {
    /** Whether the popup is shown. The popup sets it to false when the user presses Escape or
     *  presses the mouse outside the popup and its anchor element. */
    open: Holder<boolean>;
    /** The popup appears under its anchor (or above it, if there is no room below), or beside it
     *  if `beside`. Without an anchor, it appears at the top left of the window. */
    anchor?: PopupAnchor;
    beside?: boolean;
    children?: ReactNode;
}

export interface PopupProps extends PopupBaseProps, ComponentExtras.Popup {}

/** A command in a menu. */
export interface MenuCommand {
    label: ReactNode;
    icon?: ReactNode;
    /** The command's keyboard shortcut, such as `'Ctrl+S'`. It is only shown: the app must
     *  handle the shortcut itself. */
    shortcut?: string;
    /** Makes the item a check item, checked while the holder holds true. Choosing the item
     *  toggles the holder if it has `set`. */
    checked?: ReadOnlyHolder<boolean>;
    disabled?: boolean;
    /** Items of a submenu that opens beside this item. */
    submenu?: readonly MenuItem[];
    /** Called when the user chooses the item. The menu closes first. */
    run?(): void;
}

/** An item of a menu: a command, or `'-'` for a separator line. */
export type MenuItem = MenuCommand | '-';

/** Props of a popup menu. Arrow keys, Home and End move between items, a letter moves to the
 *  next item whose label starts with it, Enter and Space choose an item, ArrowRight and
 *  ArrowLeft open and close submenus, and Escape closes the innermost menu. */
export interface MenuProps extends Omit<PopupBaseProps, 'children'>, ComponentExtras.Menu {
    items: readonly MenuItem[];
}

/** Props of a button that opens a menu under it. */
export interface MenuButtonProps extends Omit<ButtonBaseProps, 'onClick'>, ComponentExtras.MenuButton {
    items: readonly MenuItem[];
}

/** Props of an area whose context menu (from a right click or the keyboard) is a `Menu`. */
export interface ContextMenuProps extends ElementProps, ComponentExtras.ContextMenu {
    items: readonly MenuItem[];
    children?: ReactNode;
}

/** A button in a Modal's row of buttons. */
export interface ModalButton extends Omit<ButtonBaseProps, 'children' | 'onClick'> {
    label: ReactNode;
    /** Called when the button is clicked. Then the modal closes, unless this returns false. */
    onClick?(): unknown;
}

/** Props of a modal dialog, which blocks the rest of the page while it is open. Its `title` is
 *  its heading, not `ElementProps.title`. */
export interface ModalProps extends Omit<ElementProps, 'title'>, ComponentExtras.Modal {
    /** Whether the modal is shown. The modal sets it to false when the user presses Escape or
     *  clicks one of `buttons`. */
    open: Holder<boolean>;
    title?: ReactNode;
    children?: ReactNode;
    buttons?: readonly ModalButton[];
    /** Closes the modal when the user clicks outside it. */
    closeOnBackdropClick?: boolean;
}

/** A message with a title and buttons, for `MessageBoxFunc`. */
export interface MessageBoxContent {
    title?: ReactNode;
    /** The message: content, or a component that renders it (which can use hooks). */
    detail: FunctionComponent | ReactNode;
    buttons?: readonly ModalButton[];
}

/** Shows a message in a `MessageBox`, replacing the message it shows, or hides the box if `msg`
 *  is undefined. The promise resolves when the message is hidden: by the user (with Escape, one
 *  of its buttons, or if it has none, a click outside it), by another call, or after `timeout`
 *  milliseconds if `timeout` is positive, or when the MessageBox unmounts. */
export type MessageBoxFunc = (msg?: FunctionComponent | ReactNode | MessageBoxContent, timeout?: number)
    => Promise<void>;

/** Where a `MessageBox` puts its `MessageBoxFunc`, such as the result of `useRef()`. */
export interface MessageBoxRef {
    current: MessageBoxFunc | undefined;
}

/** Either a `MessageBoxFunc` (from `useMessageBox()`) or a `MessageBoxRef`
 *  (for `<MessageBox show={ref}/>`). */
export type MessageBoxTarget = MessageBoxFunc | MessageBoxRef;

export interface MessageBoxProps extends ElementProps {
    /** The MessageBox stores its `MessageBoxFunc` here while it is mounted. */
    show: MessageBoxRef;
}

/** Props of `MessageBoxProvider`; extra element props are forwarded to its `MessageBox`. */
export interface MessageBoxProviderProps extends ElementProps {
    children?: ReactNode;
}

/** A tab of `Tabs` or `TabStrip`. */
export interface TabItem {
    /** Identifies the tab: unique among the tabs. */
    id: string;
    label: ReactNode;
    icon?: ReactNode;
    /** What the tab's panel shows (TabStrip does not use it). */
    content?: ReactNode;
    /** Shows a close button on the tab, which calls `onClose`, as the Delete key does. */
    closable?: boolean;
    /** The id of the tab's panel (`aria-controls`), for a TabStrip whose app shows the panels
     *  itself; by default, an id made from the `idPrefix`, which TabPanels uses too. */
    panelId?: string;
}

interface TabStripBaseProps extends ElementProps {
    tabs: readonly TabItem[];
    /** The `id` of the selected tab. */
    selected: Holder<string>;
    vertical?: boolean;
    /** Shown before the tabs, on the same line. */
    atStart?: ReactNode;
    /** Shown after the tabs, in an area that fills the rest of the strip, against its far end. Content
     *  that grows (`style={{ flexGrow: 1 }}`) fills the area. */
    atEnd?: ReactNode;
    /** Called when the user closes a closable tab. The app should remove it from `tabs`; if it was
     *  selected, the tab beside it becomes selected. To keep the tab, e.g. until the user answers a
     *  question, return false. */
    onClose?(id: string): unknown;
    /** Give a TabStrip and its TabPanels the same `idPrefix` to tell screen readers which panel
     *  belongs to which tab. `Tabs` does this for you. */
    idPrefix?: string;
}

/** Props of a row (or column) of tabs. Arrow keys, Home and End select other tabs. The accessibility
 *  props, such as `aria-label`, go on the element with the role `tablist`, which holds the tabs only. */
export interface TabStripProps extends TabStripBaseProps, ComponentExtras.TabStrip {}

/** Props of the panels of tabs, which show the selected tab's `content`. */
export interface TabPanelsProps extends ElementProps, ComponentExtras.TabPanels {
    tabs: readonly TabItem[];
    selected: ReadOnlyHolder<string>;
    /** Keeps the panels of unselected tabs mounted but hidden, so that they keep their state
     *  (such as a terminal's text or an iframe's page). By default, only the selected panel is
     *  mounted. */
    keepMounted?: boolean;
    idPrefix?: string;
}

/** Props of tabs with their panels: a TabStrip, and TabPanels after it (or beside it, if
 *  `vertical`). */
export interface TabsProps extends Omit<TabStripBaseProps, 'idPrefix'>, Pick<TabPanelsProps, 'keepMounted'>,
    ComponentExtras.Tabs {}

/** Props of a row of joined command buttons, such as `m.Button`s or `m.MenuButton`s. */
export interface ButtonBarProps extends ElementProps, ComponentExtras.ButtonBar {
    children?: ReactNode;
    vertical?: boolean;
}

// ---- Lists, searchable selects, combo boxes and multiple choices ----

/** The props of an editor that do not depend on the type of its value: what `useField` and the
 *  heads' frame helpers use. Every editor's props fit this type. */
export interface UntypedEditorProps extends Omit<EditorProps<unknown>, 'value' | 'preview'> {
    value?: UntypedHolder;
    /** What a ListBox has instead of `value` if it can choose several options. */
    selection?: UntypedHolder;
}

/** A holder whose value has an unknown type. */
export interface UntypedHolder {
    get(): unknown;
    readonly $name?: string;
    set?(value: never): void;
}

/** Props of editors that choose any number of options. The value is an array, as models usually
 *  store lists; the editors store the chosen options in the order of `list`, followed by any
 *  values that are not among the options, which they keep. The holder may hold a `T[]` or a
 *  `readonly T[]`. */
export interface MultiChoiceEditorProps<T> extends EditorProps<readonly T[], T[]>,
    Pick<ChoiceEditorProps<T>, 'list' | 'getLabel' | 'getKey' | 'equals'> {}

/** How clicks and keys select rows in a `ListBox`: `'single'` chooses one row at a time,
 *  `'multi'` chooses several rows with Ctrl/Shift, `'invertCtrl'` toggles rows on plain clicks
 *  without holding Ctrl, and `'none'` leaves selection unchanged (calling `onPick` only). */
export type SelectionMode = 'single' | 'multi' | 'invertCtrl' | 'none';

/** Adds a first option that stores `noneValue` (undefined by default) when `noneLabel` or
 *  `noneValue` is not undefined. Its label is "(None)" (translated by `t`) by default. To add this
 *  option for a T that excludes undefined, supply `noneValue`. T is never inferred from `noneValue`. */
export type NoneOptionProps<T> = { noneLabel?: ReactNode; noneValue?: NoInfer<T> }
    // The intersection lets generic heads access and forward these props before T is known.
    & (undefined extends T ? unknown : { noneLabel?: never; noneValue?: never } | { noneValue: NoInfer<T> });

/** Props of a list of options that the user can scroll through and choose one or several of. */
export type ListBoxProps<T> = Omit<ChoiceEditorProps<T>, 'value' | 'preview'> & ListBoxChoice<T>
    & ComponentExtras.ListBox & {
        /** Content shown when there are no options. */
        placeholder?: ReactNode;
        /** The estimated height of a row in pixels, which a virtualized list assumes for the rows
         *  that it has not shown yet. The head's default suits rows of one line. */
        rowHeight?: number;
        /** Renders only the rows near the visible part of the list. By default, a list does this if
         *  it has more than 100 options. */
        virtualize?: boolean;
        /** The row of the keyboard cursor, which arrow keys move, and which Space and Enter act on:
         *  the index of an option, or -1 for the "(None)" row, if the list has one. Lower numbers
         *  (or -1 without that row) mean no row. The list keeps it itself unless given a holder,
         *  which lets another component move it, such as the text box of a ComboBox. */
        cursor?: Holder<number>;
        /** False keeps the focus out of the list, so that it stays in the component that moves
         *  `cursor`. Rows can still be clicked. */
        focusable?: boolean;
        /** Called after the user chooses a row by clicking it (without Shift or Ctrl), pressing
         *  Enter, or pressing Space in a single-choice list, but not when the cursor merely moves.
         *  For the "(None)" row, `option` is `noneValue` and `index` is -1. */
        onPick?(option: T, index: number): void;
    };

/** The holder and selection mode of a ListBox: `value` for one option, or `selection` for several.
 *  Without either, the list only shows its options (and calls `onPick`). */
export type ListBoxChoice<T> =
    // The union with `NoNoneOption` lets generic code render a ListBox of T without a none option
    | (Pick<ChoiceEditorProps<T>, 'value' | 'preview'> & {
        selection?: never;
        /** Selection behavior: `'single'` (default with `value`), `'multi'` (default with
         *  `selection`, except `'invertCtrl'` in React Native), `'invertCtrl'` (plain click
         *  toggles rows), or `'none'` (default without a holder; leaves selection unchanged and
         *  calls `onPick` only). */
        selMode?: 'single' | 'none';
    } & (NoneOptionProps<T> | NoNoneOption))
    | (Pick<MultiChoiceEditorProps<T>, 'preview'> & NoNoneOption & {
        value?: never;
        /** The chosen options, for a list in which the user can choose several. */
        selection: MultiChoiceEditorProps<T>['value'];
        selMode?: SelectionMode;
    })
    | (NoNoneOption & { value?: never; preview?: never; selection?: never; selMode?: 'none' });
type NoNoneOption = { noneLabel?: never; noneValue?: never };

/** Props of a text box (see `StringEditorProps`) whose options are suggestions, listed under it
 *  while they match the text typed. `stringify` gives each option's text. */
export type ComboBoxProps<T = string> = StringEditorProps<T> & ChoiceEditorProps<T> & ComponentExtras.ComboBox;
export type ToggleButtonsProps<T> = MultiChoiceEditorProps<T> & ArrangedChoiceProps & ComponentExtras.ToggleButtons;
export type CheckBoxGroupProps<T> = MultiChoiceEditorProps<T> & ArrangedChoiceProps & ComponentExtras.CheckBoxGroup;

// ---- Dates and times ----

/** Requires `codec` unless the editor can convert T itself: unless T is `Default`, null or
 *  undefined. */
export type CodecProps<T, V, Default> = { codec?: Codec<T, V> }
    // An intersection, as in `NoneOptionProps`, so that generic code can read `codec`
    & ([T] extends [Default | null | undefined] ? unknown : { codec: Codec<T, V> });

/** Props of the editors of dates and times, which edit them as text in an `e.TextBox`. */
export interface DateEditorProps<T> extends EditorProps<T>, TextEntryProps<T> {
    /** The value stored when the user erases the text, e.g. undefined for a
     *  `Holder<Date | undefined>`. Without it, an empty box is an error. */
    blank?: T;
}

/** Props of a DateBox, which edits a date: by default, a `Date` at midnight UTC or a "YYYY-MM-DD"
 *  string (see `dateCodec`), and other types with a `codec`. */
export type DateBoxProps<T = Date> = DateEditorProps<T> & CodecProps<T, Date, Date | string>
    & ComponentExtras.DateBox;
/** Props of a TimeBox, which edits a time of day: by default, milliseconds since midnight. */
export type TimeBoxProps<T = number> = DateEditorProps<T> & CodecProps<T, number, number>
    & ComponentExtras.TimeBox & {
        /** The smallest unit of time shown: `'minute'` (the default) or `'second'`. */
        precision?: 'minute' | 'second';
        /** The minutes between the times that the time picker lists (30 by default). */
        step?: number;
    };
/** Props of a DateTimeBox, which edits an instant, shown in local time: by default, a `Date`. */
export type DateTimeBoxProps<T = Date> = DateEditorProps<T> & Pick<TimeBoxProps, 'precision' | 'step'>
    & CodecProps<T, Date, Date> & ComponentExtras.DateTimeBox;

// ---- Colors ----

/** A color: a CSS color such as "#ff8000" or "red" (heads other than the HTML ones know names such
 *  as "red" if the app imports `@loyc/hydral/css/namedColors`), or a number 0xTTRRGGBB whose top byte
 *  is transparency (0 is opaque), so that 0xFF0000 is opaque red. Among strings, the color editors
 *  understand only # codes (see `parseColorCode`); they show others, but cannot place them on the
 *  wheel or the bars. */
export type PresetColor = string | number;

/** The types of value that color editors hold: a color, or a "none" value (see `noneValue`). */
export type HeldColor = PresetColor | null | undefined;

/** Props of every editor of colors. */
export interface ColorEditorProps<T extends HeldColor> extends EditorProps<T> {
    /** Converts the holder's values to color numbers (0xTTRRGGBB) and back. By default (see
     *  `colorCodec`), a holder holds a # code or a number, and gets back the type that it held: a
     *  string ("#rrggbb", or "#rrggbbaa" if transparent) unless it held a number. */
    codec?: Codec<T, number>;
    /** The value that means "no color", such as "use the default color" (undefined by default). */
    noneValue?: NoInfer<T>;
    /** The color shown while the value is `noneValue`, such as the default color. */
    noneColor?: PresetColor;
}

/** Props of a grid of buttons, one per preset color (the options), of which the user chooses one.
 *  `getLabel` gives each button's name and tooltip. */
export type PresetColorsProps<T extends HeldColor = string> = ChoiceEditorProps<T> & ComponentExtras.PresetColors & {
    /** The buttons in each row (6 by default). */
    columns?: number;
};
/** Props of a disc that edits a color's hue (around it) and saturation (from its center out). */
export type ColorWheelProps<T extends HeldColor = string> = ColorEditorProps<T> & ComponentExtras.ColorWheel;
/** Props of a bar that edits one channel of a color. */
export type ColorBarProps<T extends HeldColor = string> = ColorEditorProps<T> & ComponentExtras.ColorBar & {
    channel: ColorChannel;
};
/** Props of a panel that edits a color with a wheel, bars, preset colors and a text box, and whose
 *  CheckBox labeled `noneLabel` stores `noneValue`. */
export type ColorChoiceProps<T extends HeldColor = string> = ColorEditorProps<T> & NoneOptionProps<T>
    & ComponentExtras.ColorChoice & {
        /** Groups of preset colors, each shown as a grid of buttons (`e.PresetColors`); by default,
         *  one group, `ColorBlindPresets`. Apps can add groups such as recently used colors. */
        presets?: readonly (readonly PresetColor[])[];
        /** Shows an opacity bar, and accepts #rgba and #rrggbbaa in the text box, so that the user
         *  can choose transparent colors. */
        allowTransparent?: boolean;
    };
/** Props of a text box for a color code, after a sample of the color, with a button that opens a
 *  ColorChoice. */
export type ColorSelectProps<T extends HeldColor = string> = ColorEditorProps<T> & NoneOptionProps<T>
    & Pick<ColorChoiceProps, 'presets' | 'allowTransparent'> & ComponentExtras.ColorSelect;
