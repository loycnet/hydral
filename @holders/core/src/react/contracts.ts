import type { ReactNode } from 'react';

import type { StyleProperties } from '../css/types.js';
import type { HolderGet } from '../holders.js';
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
