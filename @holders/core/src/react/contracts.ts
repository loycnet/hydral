import type { FunctionComponent, ReactNode } from 'react';

import type { StyleProperties } from '../css/types.js';
import type { Holder, HolderGet } from '../holders.js';
import type { Unit } from '../units.js';
import type { Message } from '../validation.js';

// Props of the widgets that every head provides. They are defined by the type of data a widget
// edits, not by how it looks, so that e.g. a Slider and a NumberBox take the same props.
// Each widget's props also include an empty `...Extras` interface, which heads augment with
// props of their own; see docs/widgets.md.

/** Where a field's label goes: before it, above it, inside its top border, or nowhere (in which
 *  case the label only names the control for screen readers). */
export type LabelPlacement = 'left' | 'top' | 'border' | 'none';

/** How a widget shows its `tooltip`: in an InfoTip after the widget, or as a plain `title`. */
export type TooltipMode = 'infotip' | 'title';

/** Props of every widget. */
export interface WidgetProps {
    /** Classes added to the widget's root, after its default classes. */
    className?: string;
    /** The widget's own style. Nested rules such as `'&:hover'` and `'& > label'` style its
     *  states and parts. */
    style?: StyleProperties;
    id?: string;
}

/** Props that a field frame (`m.Field`) shows around an editor's control. */
export interface FieldProps {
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
}

/** Props of every editor: a widget that shows and changes a value in a holder. */
export interface EditorProps<T> extends WidgetProps, FieldProps {
    /** The value. The editor is read-only if the holder has no `set` function. */
    value: HolderGet<T>;
    /** Overrides `ReadOnlyContext`. */
    readOnly?: boolean;
    disabled?: boolean;
    autoFocus?: boolean;
}

/** Props of editors that edit a value as text. */
export interface StringEditorProps<T = string> extends EditorProps<T> {
    /** Converts text to a value, or returns (or throws) an Error. Required unless T is string. */
    parse?(text: string, oldValue: T): T | Error;
    /** Converts a value to text; the default is `String(value)`. */
    stringify?(value: T): string;
    placeholder?: string;
    /** Keeps unparseable text and its error after the editor loses focus, instead of reverting. */
    keepBadText?: boolean;
    /** With `keepBadText`, shows errors while typing rather than after the editor loses focus. */
    showErrorEarly?: boolean;
}

/** Props of editors of numbers. `min`, `max` and `step` are in the holder's units. */
export interface NumberEditorProps<T extends number | undefined = number> extends EditorProps<T> {
    min?: number;
    max?: number;
    /** The change made by arrow keys and the mouse wheel: by default, 1 in the units shown. */
    step?: number;
    /** Refuses numbers with a fractional part. */
    integer?: boolean;
    /** A `Unit` converts between the holder's units and the units shown; a string is only shown. */
    unit?: Unit | string;
    /** Digits after the decimal point to round displayed numbers to; the unit's by default. */
    decimals?: number;
    /** The value stored when the user erases the text. Without it, an empty box is an error. */
    blank?: T;
    placeholder?: string;
    keepBadText?: boolean;
    showErrorEarly?: boolean;
}

/** Props of editors of booleans. */
export interface BoolEditorProps extends EditorProps<boolean> {}

/** Props of editors that choose one of several options. */
export interface ChoiceEditorProps<T> extends EditorProps<T> {
    options: readonly T[];
    /** Shows an option; the default is `String(option)`. */
    optionLabel?(option: T): ReactNode;
    /** Makes a key for an option, unique among the options; the default is its index. */
    optionKey?(option: T, index: number): string;
}

export interface ButtonProps extends WidgetProps {
    children?: ReactNode;
    onClick?(): void;
    disabled?: boolean;
    tooltip?: ReactNode;
    tooltipMode?: TooltipMode;
    /** Marks the button as the main one among several, such as OK in a dialog. */
    primary?: boolean;
    /** Focuses the button when it mounts, such as the default answer of a question. */
    autoFocus?: boolean;
}

export interface FlexProps extends WidgetProps {
    children?: ReactNode;
    /** Space between children: pixels, or CSS text such as `'1em'`. */
    gap?: number | string;
}

export interface InfoTipProps extends WidgetProps {
    children: ReactNode;
}

/** Props of `m.Field`, the frame that editors put around their controls. */
export interface FieldFrameProps extends WidgetProps, FieldProps {
    /** The editor's type, such as `'TextBox'`, for styling. */
    type: string;
    /** The `id` of the control, which the label refers to. */
    controlId?: string;
    /** The message to show, as chosen by `useField`. */
    message?: Message;
    /** States of the editor, such as `'invalid'` or `'read-only'`, for styling. */
    states?: readonly string[];
    children: ReactNode;
}

export interface TextBoxExtras {}
export interface TextAreaExtras {}
export interface NumberBoxExtras {}
export interface SliderExtras {}
export interface CheckBoxExtras {}
export interface SwitchExtras {}
export interface RadioGroupExtras {}
export interface SegmentedControlExtras {}
export interface SelectExtras {}
export interface ButtonExtras {}
export interface FlexExtras {}
export interface InfoTipExtras {}
export interface FieldExtras {}

export type TextBoxProps<T = string> = StringEditorProps<T> & TextBoxExtras;
export type TextAreaProps<T = string> = StringEditorProps<T> & TextAreaExtras;
export type NumberBoxProps<T extends number | undefined = number> = NumberEditorProps<T> & NumberBoxExtras;
export type SliderProps<T extends number | undefined = number> = NumberEditorProps<T> & SliderExtras;
export type CheckBoxProps = BoolEditorProps & CheckBoxExtras;
export type SwitchProps = BoolEditorProps & SwitchExtras;
export type RadioGroupProps<T> = ChoiceEditorProps<T> & RadioGroupExtras;
export type SegmentedControlProps<T> = ChoiceEditorProps<T> & SegmentedControlExtras;
export type SelectProps<T> = ChoiceEditorProps<T> & SelectExtras;
export type FullButtonProps = ButtonProps & ButtonExtras;
export type FullFlexProps = FlexProps & FlexExtras;
export type FullInfoTipProps = InfoTipProps & InfoTipExtras;
export type FullFieldFrameProps = FieldFrameProps & FieldExtras;

// ---- Popups, menus, dialogs and tabs ----

/** A point or a rectangle in window coordinates, such as a DOMRect. */
export interface WindowArea {
    x: number;
    y: number;
    width?: number;
    height?: number;
}

/** Something that measures itself, such as an HTML element. */
export interface Measurable {
    getBoundingClientRect(): WindowArea;
}

/** What a popup appears next to: an area, something that measures itself (such as an HTML
 *  element, which the popup then follows when the page scrolls), or a ref to either. */
export type PopupAnchor = WindowArea | Measurable | { readonly current: WindowArea | Measurable | null };

export interface PopupProps extends WidgetProps {
    /** Whether the popup is shown. The popup sets it to false when the user presses Escape or
     *  presses the mouse outside the popup and its anchor element. */
    open: Holder<boolean>;
    /** The popup appears under its anchor (or above it, if there is no room below), or beside it
     *  if `beside`. Without an anchor, it appears at the top left of the window. */
    anchor?: PopupAnchor;
    beside?: boolean;
    children?: ReactNode;
}

/** A command in a menu. */
export interface MenuCommand {
    label: ReactNode;
    icon?: ReactNode;
    /** The command's keyboard shortcut, such as `'Ctrl+S'`. It is only shown: the app must
     *  handle the shortcut itself. */
    shortcut?: string;
    /** Makes the item a check item, checked while the holder holds true. Choosing the item
     *  toggles the holder if it has `set`. */
    checked?: HolderGet<boolean>;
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
export interface MenuProps extends Omit<PopupProps, 'children'> {
    items: readonly MenuItem[];
}

/** Props of a button that opens a menu under it. */
export interface MenuButtonProps extends Omit<ButtonProps, 'onClick'> {
    items: readonly MenuItem[];
}

/** Props of an area whose context menu (from a right click or the keyboard) is a `Menu`. */
export interface ContextMenuProps extends WidgetProps {
    items: readonly MenuItem[];
    children?: ReactNode;
}

/** A button in a Modal's row of buttons. */
export interface ModalButton extends Omit<ButtonProps, 'children' | 'onClick'> {
    label: ReactNode;
    /** Called when the button is clicked. Then the modal closes, unless this returns false. */
    onClick?(): unknown;
}

/** Props of a modal dialog, which blocks the rest of the page while it is open. */
export interface ModalProps extends WidgetProps {
    /** Whether the modal is shown. The modal sets it to false when the user presses Escape or
     *  clicks one of `buttons`. */
    open: Holder<boolean>;
    title?: ReactNode;
    children?: ReactNode;
    buttons?: readonly ModalButton[];
    /** Closes the modal when the user clicks outside it. */
    closeOnBackdropClick?: boolean;
}

/** A message with a title and buttons, for `MessageBoxFn`. */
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
export type MessageBoxFn = (msg?: FunctionComponent | ReactNode | MessageBoxContent, timeout?: number)
    => Promise<void>;

/** Where a `MessageBox` puts its `MessageBoxFn`, such as the result of `useRef()`. */
export interface MessageBoxRef {
    current: MessageBoxFn | undefined;
}

export interface MessageBoxProps extends WidgetProps {
    /** The MessageBox stores its `MessageBoxFn` here while it is mounted. */
    show: MessageBoxRef;
}

/** A tab of `Tabs` or `TabStrip`. */
export interface TabInfo {
    /** Identifies the tab: unique among the tabs. */
    id: string;
    label: ReactNode;
    icon?: ReactNode;
    /** What the tab's panel shows (TabStrip does not use it). */
    content?: ReactNode;
    /** Shows a close button on the tab, which calls `onClose`, as the Delete key does. */
    closable?: boolean;
}

/** Props of a row (or column) of tabs. Arrow keys, Home and End select other tabs. */
export interface TabStripProps extends WidgetProps {
    tabs: readonly TabInfo[];
    /** The `id` of the selected tab. */
    selected: Holder<string>;
    vertical?: boolean;
    /** Called when the user closes a closable tab. The app should remove it from `tabs`, and if
     *  it was selected, select another. */
    onClose?(id: string): void;
    /** Give a TabStrip and its TabPanels the same `idPrefix` to tell screen readers which panel
     *  belongs to which tab. `Tabs` does this for you. */
    idPrefix?: string;
}

/** Props of the panels of tabs, which show the selected tab's `content`. */
export interface TabPanelsProps extends WidgetProps {
    tabs: readonly TabInfo[];
    selected: HolderGet<string>;
    /** Keeps the panels of unselected tabs mounted but hidden, so that they keep their state
     *  (such as a terminal's text or an iframe's page). By default, only the selected panel is
     *  mounted. */
    keepMounted?: boolean;
    idPrefix?: string;
}

/** Props of tabs with their panels: a TabStrip, and TabPanels after it (or beside it, if
 *  `vertical`). */
export interface TabsProps extends Omit<TabStripProps, 'idPrefix'>, Pick<TabPanelsProps, 'keepMounted'> {}

/** Props of a row of joined command buttons, such as `m.Button`s or `m.MenuButton`s. */
export interface ButtonBarProps extends WidgetProps {
    children?: ReactNode;
    vertical?: boolean;
}

export interface PopupExtras {}
export interface MenuExtras {}
export interface MenuButtonExtras {}
export interface ContextMenuExtras {}
export interface ModalExtras {}
export interface TabsExtras {}
export interface TabStripExtras {}
export interface TabPanelsExtras {}
export interface ButtonBarExtras {}

export type FullPopupProps = PopupProps & PopupExtras;
export type FullMenuProps = MenuProps & MenuExtras;
export type FullMenuButtonProps = MenuButtonProps & MenuButtonExtras;
export type FullContextMenuProps = ContextMenuProps & ContextMenuExtras;
export type FullModalProps = ModalProps & ModalExtras;
export type FullTabsProps = TabsProps & TabsExtras;
export type FullTabStripProps = TabStripProps & TabStripExtras;
export type FullTabPanelsProps = TabPanelsProps & TabPanelsExtras;
export type FullButtonBarProps = ButtonBarProps & ButtonBarExtras;
