import { useContext, useId, useState, type ReactNode } from 'react';

import { formatNumber, parseTypedNumber } from '../numbers.js';
import { t } from '../translation.js';
import { Unit } from '../units.js';
import { getThrownMessage, Message } from '../validation.js';
import { LabelPlacementContext, ReadOnlyContext, TooltipModeContext, useFieldMessage } from './contexts.js';
import type {
    ChoiceEditorProps, FieldFrameProps, LabelPlacement, NumberEditorProps, StringEditorProps, TooltipMode,
    UntypedEditorProps,
} from './contracts.js';
import { pickWidgetEvents } from './events.js';
import { runInAction } from './reactivity.js';
import { getClassNames, pickAccessibilityProps } from './styling.js';
import { getNodeText } from './text.js';

// Head-neutral behavior of editors. A head's widget calls one of these hooks, forwards the
// platform's events to the functions it returns, and renders the result.

/** What `useField` works out about an editor from its props and contexts. */
export interface FieldState {
    /** An id for the control, so that the label can refer to it. */
    controlId: string;
    readOnly: boolean;
    disabled: boolean;
    /** Neither read-only nor disabled. */
    editable: boolean;
    labelPlacement: LabelPlacement | undefined;
    /** The text of the label (see `getNodeText`), or undefined if it has none. Heads that cannot
     *  refer to the label from the control, such as React Native's, name the control with it. */
    labelText: string | undefined;
    tooltipMode: TooltipMode;
    /** The message to show: the editor's own error, or the most severe validation message. */
    message: Message | undefined;
    /** States for styling: `'read-only'`, `'disabled'`, `'invalid'` (an error is shown) or
     *  `'warning'` (a less severe message is shown). */
    states: string[];
}

/** Resolves an editor's read-only status, label and tooltip settings, and validation message. */
export function useField(p: UntypedEditorProps, ownError?: Message): FieldState {
    const generatedId = useId();
    const readOnly = useReadOnly(p);
    const labelPlacementContext = useContext(LabelPlacementContext);
    const tooltipModeContext = useContext(TooltipModeContext);
    const message = useFieldMessage(p.value.$name, ownError, p.messages);
    const labelPlacement = p.labelPlacement ?? labelPlacementContext;
    const tooltipMode = p.tooltipMode ?? tooltipModeContext;
    const states: string[] = [];
    if (readOnly)
        states.push('read-only');
    if (p.disabled)
        states.push('disabled');
    if (message)
        states.push(message.severity === 'Error' ? 'invalid' : 'warning');
    return { controlId: p.id ?? generatedId, readOnly, disabled: !!p.disabled, editable: !readOnly && !p.disabled,
             labelPlacement, labelText: getNodeText(p.label) || undefined, tooltipMode, message, states };
}

/** Gets the props of `m.Field` for an editor of the given type, including the editor's event
 *  handlers, which go on the frame (the editor's root). */
export function getFieldFrameProps(type: string, p: UntypedEditorProps, field: FieldState)
    : Omit<FieldFrameProps, 'children'> {
    return {
        ...pickWidgetEvents(p),
        ...pickAccessibilityProps(p),
        type, className: getClassNames(p), style: p.style, label: p.label, tooltip: p.tooltip, atStart: p.atStart,
        atEnd: p.atEnd, labelPlacement: field.labelPlacement, tooltipMode: field.tooltipMode,
        message: field.message, states: field.states, controlId: field.controlId,
    };
}

/** Runs a non-text editor's changes in an action, reports thrown errors, and refreshes the
 *  editor even when its holder does not provide observable updates. */
export function useEditorAction(p: UntypedEditorProps) {
    const [state, setState] = useState<{ error?: Message }>({});
    const readOnly = useReadOnly(p);
    return {
        error: state.error,
        change(action: () => void): void {
            if (!readOnly && !p.disabled)
                setState({ error: tryRunAction(action) });
        },
    };
}

/** What `useTextEditing` gives a text box. */
export interface TextEditing<T = unknown> {
    /** The text to show in the box. */
    text: string;
    /** An error from parsing the text or from the holder's `set`, if it should be shown now. */
    error: Message | undefined;
    onTextChange(text: string): void;
    onFocus(): void;
    onBlur(): void;
    /** Handles a key, named as in `KeyboardEvent.key`. Returns true if the key was used, in
     *  which case the head should prevent its default action. Escape reverts unsaved text. */
    onKey(key: string): boolean;
    /** Discards unsaved text and its error, showing the stored value again. */
    revert(): void;
    /** Stores a value that did not come from typed text, such as a stepped number, discarding
     *  unsaved text. An Error, or an error thrown by the holder's `set`, is shown instead. */
    store(value: T | Error): void;
}

interface TextEditingState {
    /** Text that differs from the stored value: unparseable text, or text being typed. */
    tempText?: string;
    /** The stored value's text when `tempText` was typed. If the value changes elsewhere, e.g.
     *  when an app clears a box after sending its text, the box shows the new value instead. */
    tempTextFor?: string;
    error?: Message;
    hasFocus?: boolean;
    /** Whether the box had an error when it last lost focus. */
    hadError?: boolean;
}

/** Text editing for a holder of any type: valid text is stored immediately; text that does not
 *  parse stays in the box with an error until the box loses focus (or longer with
 *  `keepBadText`); an error thrown by the holder's `set` is shown the same way. While the box
 *  has focus, it shows `stringifyForEditing(value)` if given, e.g. a number without grouping. */
export function useTextEditing<T>(p: StringEditorProps<T>, stringifyForEditing?: (value: T) => string)
    : TextEditing<T> {
    const [state, setState] = useState<TextEditingState>({});
    const readOnly = useReadOnly(p);
    const update = (change: TextEditingState) => setState(s => ({ ...s, ...change }));
    const value = p.value.get();
    const valueText = stringifyValue(p, value);
    const isStale = state.tempText !== undefined && state.tempTextFor !== valueText;
    const tempText = isStale ? undefined : state.tempText;
    const showError = (!p.keepBadText || p.showErrorEarly || state.hadError) && !isStale;
    const isEditable = !readOnly && !p.disabled;
    const revert = () => update({ tempText: undefined, error: undefined });
    return {
        text: tempText ?? (state.hasFocus && stringifyForEditing ? stringifyForEditing(value) : valueText),
        error: showError ? state.error : undefined,
        onTextChange(text: string) {
            if (isEditable) {
                let parsed: T | Error;
                try {
                    parsed = p.parse ? p.parse(text, value) : parseAsString(text);
                } catch (e) {
                    parsed = e instanceof Error ? e : new Error(String(e));
                }
                const error = trySet(parsed);
                // The text of the value stored (or kept), so that a later change elsewhere shows
                const tempTextFor = stringifyValue(p, error || parsed instanceof Error ? value : parsed);
                // Keeping the typed text while focused stops reformatting from moving the caret,
                // but it would hide changes made elsewhere while the box is not focused.
                update(error ? { tempText: text, tempTextFor, error }
                       : { tempText: state.hasFocus ? text : undefined, tempTextFor, error });
            }
        },
        store(result: T | Error) {
            if (isEditable)
                update({ tempText: undefined, error: trySet(result) });
        },
        onFocus() {
            update({ hasFocus: true });
        },
        onBlur() {
            update(p.keepBadText ? { hasFocus: false, hadError: !!state.error }
                   : { hasFocus: false, hadError: !!state.error, tempText: undefined, error: undefined });
        },
        onKey(key: string) {
            const isReverting = key === 'Escape' && (tempText !== undefined || !!state.error);
            if (isReverting)
                revert();
            return isReverting;
        },
        revert,
    };

    // Without `parse`, T is assumed to be string, as `StringEditorProps` documents
    function parseAsString(text: string): T {
        return text as T;
    }
    /** Stores a value; returns the error to show if it is an Error or `set` throws. */
    function trySet(result: T | Error): Message | undefined {
        return result instanceof Error ? getThrownMessage(result) : tryRunAction(() => p.value.set?.(result));
    }
}

/** Gets the steps that a key takes in a number editor: 1 for ArrowUp, -1 for ArrowDown, else 0. */
export function getStepsForKey(key: string): number {
    return key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0;
}

/** What `useNumberEditing` gives a number box. */
export interface NumberEditing<T extends number | undefined = number> extends TextEditing<T> {
    /** Adds `steps` times the step to the value, within `min` and `max`. Heads call it for
     *  ArrowUp and ArrowDown (which `onKey` already handles) and step buttons. */
    stepBy(steps: number): void;
    /** Effective lower limit in the holder's base units (from `displayRange.min` or `min`). */
    min: number | undefined;
    /** Effective upper limit in the holder's base units (from `displayRange.max` or `max`). */
    max: number | undefined;
    /** The step in the holder's base units: from `displayRange.step`, `step`, or one unit as
     *  shown. */
    step: number;
    /** Whether the caller gave an explicit step (`step` or `displayRange.step`), so heads show
     *  step buttons. */
    hasStep: boolean;
    /** Checks a number in the holder's units against `integer`, `min` and `max`, for `store()`. */
    check(value: number): T | Error;
    /** The unit's suffix (or the `unit` text), to show after the box; undefined if `hideUnit`. */
    unitText: string | undefined;
}

/** Number editing: parses typed numbers in the user's locale (see `parseTypedNumber`),
 *  converts between the holder's units and a `Unit`, checks `min`, `max` and `integer`, shows
 *  digit grouping except while editing, and steps the value with arrow keys. */
export function useNumberEditing<T extends number | undefined>(p: NumberEditorProps<T>, locale?: string)
    : NumberEditing<T> {
    const unit = p.unit instanceof Unit ? p.unit : undefined;
    const decimals = p.decimals ?? unit?.decimals;
    const dr = p.displayRange;
    const min = dr?.min !== undefined ? (unit ? unit.toBase(dr.min) : dr.min) : p.min;
    const max = dr?.max !== undefined ? (unit ? unit.toBase(dr.max) : dr.max) : p.max;
    const step = dr?.step !== undefined ? (unit ? dr.step / unit.factor : dr.step)
        : (p.step ?? (unit ? 1 / unit.factor : 1));
    const hasStep = p.step !== undefined || dr?.step !== undefined;
    const editing = useTextEditing<T>({
        ...p,
        parse: parseNumberText,
        stringify: value => formatValue(value, true),
    }, value => formatValue(value, false));
    const stepBy = (steps: number) => {
        const stepped = Number(((p.value.get() ?? min ?? 0) + steps * step).toPrecision(12));
        editing.store(checkNumber(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, stepped))));
    };
    return {
        ...editing,
        stepBy,
        min,
        max,
        step,
        hasStep,
        check: checkNumber,
        unitText: p.hideUnit ? undefined : unit ? unit.suffix : typeof p.unit === 'string' ? p.unit : undefined,
        onKey(key: string) {
            const steps = getStepsForKey(key);
            if (steps)
                stepBy(steps);
            return !!steps || editing.onKey(key);
        },
    };

    function formatValue(value: T, grouping: boolean): string {
        return value === undefined ? ''
            : formatNumber(unit ? unit.toDisplay(value, true) : value, { decimals, grouping, locale });
    }
    function parseNumberText(text: string): T | Error {
        const shown = parseTypedNumber(stripUnit(text), locale);
        if (shown === undefined)
            return 'blank' in p ? p.blank as T : new Error(t('Please enter a number'));
        if (shown instanceof Error)
            return shown;
        return checkNumber(unit ? unit.toBase(shown) : shown);
    }
    function checkNumber(value: number): T | Error {
        // The integer check applies to the number shown; toPrecision removes conversion noise
        const shown = unit ? Number(unit.toDisplay(value, true).toPrecision(12)) : value;
        if (p.integer && !Number.isInteger(shown))
            return new Error(t('Please enter a whole number'));
        if (min !== undefined && value < min)
            return new Error(t('The minimum is {min}', { min: formatLimit(min) }));
        if (max !== undefined && value > max)
            return new Error(t('The maximum is {max}', { max: formatLimit(max) }));
        return value as T;
    }
    // Accepts the unit's prefix and suffix if the user types them
    function stripUnit(text: string): string {
        let s = text.trim();
        if (unit?.prefix && s.startsWith(unit.prefix))
            s = s.slice(unit.prefix.length);
        const suffix = unit?.suffix ?? (typeof p.unit === 'string' ? p.unit : '');
        return suffix && s.endsWith(suffix) ? s.slice(0, -suffix.length) : s;
    }
    function formatLimit(limit: number): string {
        return unit ? unit.format(limit, false, locale) : formatNumber(limit, { decimals, grouping: true, locale });
    }
}

/** Gets the value at `fraction` (0 to 1) of a slider's track, from `min` to `max`: a whole number
 *  of `step`s from `min`, but no more than `max`. */
export function getSliderValue(fraction: number, min: number, max: number, step: number): number {
    const range = max - min, exact = Math.max(0, Math.min(1, fraction)) * range;
    // Decimal steps such as 0.1 must divide an exact endpoint without floating-point noise
    const lastStep = step > 0 ? Math.floor(Number((range / step).toPrecision(12))) : 0;
    const offset = step > 0 ? Math.min(lastStep, Math.round(exact / step)) * step : exact;
    return Math.min(max, Number((min + offset).toPrecision(12)));
}

/** Helpers for editors that choose among options. */
export interface Choice<T> {
    /** Keys of the options, in order. */
    keys: string[];
    /** The index of the option equal to the current value, or -1. */
    selectedIndex: number;
    getLabel(option: T): ReactNode;
    /** Stores the option with the given index. */
    choose(index: number): void;
}

/** Gets option keys and labels, finds the selected option, and provides a way to choose another. */
export function getChoice<T>(p: ChoiceEditorProps<T>): Choice<T> {
    const value = p.value.get();
    return {
        keys: p.options.map((_, i) => getOptionKey(p, i)),
        selectedIndex: p.options.findIndex(option => areOptionsEqual(p, option, value)),
        getLabel: option => getOptionLabel(p, option),
        choose(index: number) {
            if (index >= 0 && index < p.options.length)
                p.value.set?.(p.options[index]);
        },
    };
}

/** Converts a value to text with `stringify`, or else with `String` (null and undefined become ''). */
export function stringifyValue<T>(p: Pick<StringEditorProps<T>, 'stringify'>, value: T): string {
    return p.stringify ? p.stringify(value) : value == null ? '' : String(value);
}

/** Gets the key of option number `index`: from `optionKey`, or else the index. */
export function getOptionKey<T>(p: Pick<ChoiceEditorProps<T>, 'options' | 'optionKey'>, index: number): string {
    return p.optionKey ? p.optionKey(p.options[index], index) : String(index);
}

/** Compares two option values using `p.equals` if given, or `Object.is` otherwise.
 *  Identical values match without calling `equals`, and `undefined` only matches `undefined`. */
export function areOptionsEqual<T>(p: Pick<ChoiceEditorProps<T>, 'equals'>, a: T, b: T): boolean {
    if (Object.is(a, b))
        return true;
    return !!p.equals && a !== undefined && b !== undefined && p.equals(a, b);
}

/** Gets the label of an option: from `optionLabel`, or else the option as a string. */
export function getOptionLabel<T>(p: Pick<ChoiceEditorProps<T>, 'optionLabel'>, option: T): ReactNode {
    return p.optionLabel ? p.optionLabel(option) : String(option);
}

/** Runs an action through the reactivity adapter; returns the error it throws, if any. */
function tryRunAction(action: () => void): Message | undefined {
    try {
        runInAction(action);
        return undefined;
    } catch (e) {
        return getThrownMessage(e);
    }
}

function useReadOnly(p: UntypedEditorProps): boolean {
    const context = useContext(ReadOnlyContext);
    return (p.readOnly ?? context) || !p.value.set;
}
