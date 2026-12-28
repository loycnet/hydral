import { useContext, useId, useRef, useState, type ReactNode } from 'react';

import { getStepsForKey } from '../../all-purpose/keys.js';
import { clamp, formatNumber } from '../../all-purpose/numbers.js';
import { parseNumericInput } from '../../parsing/parseNumericInput.js';
import { runInAction } from '../../holders/reactivity.js';
import { t } from '../../language/translation.js';
import { Unit } from '../../all-purpose/units.js';
import { getThrownMessage, Message } from '../../all-purpose/validation.js';
import { LabelPlacementContext, ReadOnlyContext, TooltipModeContext, useFieldMessage } from '../framework/contexts.js';
import type {
    BooleanEditorProps, ChoiceEditorProps, EditorProps, FieldEditorFrameProps, LabelPlacement, NumberEditorProps,
    ParsedTextEntryProps, SliderProps, StringEditorProps, TooltipMode, UntypedEditorProps,
} from '../contracts/contracts.js';
import { pickElementEvents } from '../all-purpose/events.js';
import { getClassNames, pickAccessibilityProps } from '../framework/styling.js';
import { getNodeText } from '../all-purpose/text.js';

// Head-neutral behavior of editors. A head's widget calls one of these hooks, forwards the
// platform's events to the functions it returns, and renders the result.

/** What `useField` works out about an editor from its props and contexts. */
export interface FieldLogic {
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
export function useField(p: UntypedEditorProps, ownError?: Message): FieldLogic {
    const generatedId = useId();
    const readOnly = useReadOnly(p);
    const labelPlacementContext = useContext(LabelPlacementContext);
    const tooltipModeContext = useContext(TooltipModeContext);
    const message = useFieldMessage((p.selection ?? p.value)?.$name, ownError, p.messages);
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

/** Gets the props of `m.FieldEditorFrame` for an editor of the given type, including the editor's
 *  event handlers, which go on the frame (the editor's root). */
export function getFieldFrameProps(type: string, p: UntypedEditorProps, field: FieldLogic)
    : Omit<FieldEditorFrameProps, 'children'> {
    return {
        ...pickElementEvents(p),
        ...pickAccessibilityProps(p),
        type, className: getClassNames(p), style: p.style, label: p.label, tooltip: p.tooltip, atStart: p.atStart,
        atEnd: p.atEnd, labelPlacement: field.labelPlacement, tooltipMode: field.tooltipMode,
        message: field.message, states: field.states, controlId: field.controlId, pointerTarget: p.pointerTarget,
    };
}

/** Whether a FieldEditorFrame with this label placement shows its `shownValue` at the end of the
 *  label's line, where there is usually room, rather than after the control or where `p.render`
 *  puts it. */
export function isValueByLabel(p: FieldEditorFrameProps, placement: LabelPlacement): boolean {
    return p.shownValue !== undefined && p.label !== undefined && !p.render
        && (placement === 'top' || placement === 'border');
}

/** What `useEditorAction` gives a non-text editor. */
export interface EditorActionLogic<T> {
    /** An error thrown by the last action, such as one from the holder's `set`. */
    error: Message | undefined;
    /** Neither read-only nor disabled. */
    editable: boolean;
    /** Runs an action that changes the value, unless the editor is read-only or disabled. */
    change(action: () => void): void;
    /** Stores a value that the user chose (see `setEditorValue`) as `change` runs actions. */
    set(value: T): void;
    /** Calls `p.preview` with a value that the user has not confirmed, such as an option that the
     *  keyboard cursor highlights, unless the editor is read-only or disabled. */
    preview(value: T): void;
}

/** Runs a non-text editor's changes in an action, reports thrown errors, and refreshes the
 *  editor even when its holder does not provide observable updates. */
export function useEditorAction<T, TSet extends T = T>(p: EditorProps<T, TSet>): EditorActionLogic<TSet> {
    const [state, setState] = useState<{ error?: Message }>({});
    const isEditable = !useReadOnly(p) && !p.disabled;
    const editing: EditorActionLogic<TSet> = {
        error: state.error,
        editable: isEditable,
        change(action: () => void): void {
            if (isEditable)
                setState({ error: tryRunAction(action) });
        },
        set: value => editing.change(() => setEditorValue(p, value)),
        preview(value: TSet) {
            if (isEditable)
                p.preview?.(value, false, p);
        },
    };
    return editing;
}

/** Gets a boolean editor's action, field and checked state, for widgets such as CheckBox. */
export function useBoolEditor(p: BooleanEditorProps) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    return { editing, field, checked: !!p.value.get() };
}

/** Stores a value that the user gave an editor, calling `p.preview(value, true, p)` first. */
export function setEditorValue<T, TSet extends T = T>(p: EditorProps<T, TSet>, value: TSet): void {
    p.preview?.(value, true, p);
    // As a method, since holders may rely on `this`
    p.value.set?.(value);
}

/** What `useTextEditing` gives a text box. */
export interface TextEditLogic<T = unknown> {
    /** The text to show in the box. */
    text: string;
    /** An error from parsing the text or from the holder's `set`, if it should be shown now. */
    error: Message | undefined;
    onTextChange(text: string): void;
    onFocus(): void;
    onBlur(): void;
    /** Handles a key, named as in `KeyboardEvent.key`. Returns true if the key was used, in
     *  which case the head should prevent its default action. Escape reverts unsaved text, and
     *  Enter stores text that `p.preview` only previewed (but is not used, so that a form can see
     *  it too), unless the box is `multiline`. */
    onKey(key: string): boolean;
    /** Discards unsaved text and its error, showing the stored value again, and cancels a
     *  gesture that called `preview`: with `p.preview`, calls it with the stored value; without
     *  it, stores the value that the gesture started from. */
    revert(): void;
    /** Stores a value that did not come from typed text, such as a stepped number, discarding
     *  unsaved text. An Error, or an error thrown by the holder's `set`, is shown instead. */
    store(value: T | Error): void;
    /** Shows a value that the user has not confirmed, as while dragging a slider's thumb,
     *  discarding unsaved text. With `p.preview`, calls it and stores nothing until `commit`;
     *  without it, stores the value as `store` does. An Error is shown instead. */
    preview(value: T | Error): void;
    /** Ends a gesture that called `preview`, storing the value it previewed, if any. */
    commit(): void;
    /** Gets the value to show: the value that `p.preview` previewed, if it is not stored yet, or
     *  else the stored value. */
    getShownValue(): T;
}

/** Options of `useTextEditing`. */
export interface TextEditingOptions<T> {
    /** What the box shows while it has focus, e.g. a number without grouping. */
    stringifyForEditing?(value: T): string;
    /** Says that Enter types a line break, so that it does not store the text. */
    multiline?: boolean;
}

interface TextEditingState<T> {
    /** Text that differs from the stored value: unparseable text, or text being typed. */
    tempText?: string;
    /** The stored value when `tempText` was typed. If the value changes elsewhere, e.g.
     *  when an app clears a box after sending its text, the box shows the new value instead. */
    tempTextFor?: T;
    error?: Message;
    hasFocus?: boolean;
    /** Whether the box had an error when it last lost focus. */
    hadError?: boolean;
}

/** A change that the user has not confirmed: text typed with `p.preview`, or a gesture. */
interface Draft<T> {
    /** The stored value when the change began. */
    original: T;
    /** With `p.preview`, the value to store when the user confirms the change: the last value
     *  previewed, unless the text typed since does not parse. */
    pending?: { value: T };
}

/** Text editing for a holder of any type: valid text is stored immediately, or with `p.preview`,
 *  previewed, and stored when the box loses focus or gets Enter; text that does not parse stays in
 *  the box with an error until the box loses focus (or longer with `keepBadText`); an error thrown
 *  by the holder's `set` is shown the same way. While the box has focus, it shows
 *  `options.stringifyForEditing(value)` if given. */
export function useTextEditing<T>(p: StringEditorProps<T>, options?: TextEditingOptions<T>): TextEditLogic<T>;
// Sliders and color controls share draft handling but never accept typed text.
export function useTextEditing<T>(p: EditorProps<T>): Omit<TextEditLogic<T>, 'onTextChange'>;
export function useTextEditing<T>(p: EditorProps<T> & ParsedTextEntryProps<T>,
                                  options: TextEditingOptions<T> = {}): TextEditLogic<T> {
    const [state, setState] = useState<TextEditingState<T>>({});
    const draft = useRef<Draft<T> | undefined>(undefined);
    const readOnly = useReadOnly(p);
    const update = (change: TextEditingState<T>) => setState(s => ({ ...s, ...change }));
    const value = p.value.get();
    const equals = p.equals ?? Object.is;
    // tempTextFor is set whenever tempText is, even if T includes undefined.
    const isStale = state.tempText !== undefined && !equals(state.tempTextFor!, value);
    const tempText = isStale ? undefined : state.tempText;
    const showError = (!p.keepBadText || p.showErrorEarly || state.hadError) && !isStale;
    const isEditable = !readOnly && !p.disabled;
    const shownValue = getShownValue();
    const revert = () => update({ tempText: undefined, error: cancelDraft() });
    return {
        text: tempText ?? (state.hasFocus && options.stringifyForEditing ? options.stringifyForEditing(shownValue)
            : stringifyValue(p, shownValue)),
        error: showError ? state.error : undefined,
        onTextChange(text: string) {
            if (isEditable) {
                let parsed: T | Error;
                try {
                    parsed = p.parse ? p.parse(text, value) : parseAsString(text);
                } catch (e) {
                    parsed = e instanceof Error ? e : new Error(String(e));
                }
                if (p.preview) {
                    previewIfValid(parsed);
                    update({ tempText: text, tempTextFor: value, error: getErrorOf(parsed) });
                } else {
                    storeText(text, parsed);
                }
            }
        },
        store(result: T | Error) {
            if (isEditable) {
                draft.current = undefined;
                update({ tempText: undefined, error: trySet(result) });
            }
        },
        preview(result: T | Error) {
            if (isEditable && p.preview) {
                previewIfValid(result);
                update({ tempText: undefined, error: getErrorOf(result) });
            } else if (isEditable) {
                if (!draft.current)
                    draft.current = { original: value };
                update({ tempText: undefined, error: trySet(result) });
            }
        },
        commit() {
            commitDraft();
        },
        getShownValue,
        onFocus() {
            update({ hasFocus: true });
        },
        onBlur() {
            const error = commitDraft() ?? state.error;
            update(p.keepBadText ? { hasFocus: false, hadError: !!error }
                   : { hasFocus: false, hadError: !!error, tempText: undefined, error: undefined });
        },
        onKey(key: string) {
            if (key === 'Enter' && !options.multiline && getPending())
                commitDraft();
            const isReverting = key === 'Escape' && (tempText !== undefined || !!state.error || !!draft.current);
            if (isReverting)
                revert();
            return isReverting;
        },
        revert,
    };

    // StringEditorProps allows raw text only when T accepts every string.
    function parseAsString(text: string): T {
        return text as T;
    }
    /** Stores a value parsed from `text` (or shows its error), ending the draft; returns the error
     *  to show, if any. */
    function storeText(text: string | undefined, parsed: T | Error): Message | undefined {
        draft.current = undefined;
        const error = trySet(parsed);
        const tempTextFor = error || parsed instanceof Error ? value : parsed;
        // Keeping the typed text while focused stops reformatting from moving the caret,
        // but it would hide changes made elsewhere while the box is not focused.
        update(error ? { tempText: text, tempTextFor, error }
               : { tempText: state.hasFocus ? text : undefined, tempTextFor, error });
        return error;
    }
    /** Stores a value; returns the error to show if it is an Error or `set` throws. */
    function trySet(result: T | Error): Message | undefined {
        return result instanceof Error ? getThrownMessage(result) : tryRunAction(() => setEditorValue(p, result));
    }
    /** With `p.preview`, previews a value, to store it when the user confirms it; for an Error,
     *  forgets the value previewed before, if any, since there is nothing to store. */
    function previewIfValid(result: T | Error) {
        const current = draft.current && isCurrent(draft.current) ? draft.current : undefined;
        if (result instanceof Error) {
            if (current)
                current.pending = undefined;
            draft.current = current;
        } else {
            draft.current = { original: current ? current.original : value, pending: { value: result } };
            p.preview?.(result, false, p);
        }
    }
    /** Ends the draft, storing its pending value; with `p.preview`, cancels it if it has none to
     *  store, e.g. because the text typed since it was previewed does not parse. Returns the error
     *  to show, if any. */
    function commitDraft(): Message | undefined {
        const pending = getPending();
        let error: Message | undefined;
        if (pending && isEditable)
            error = storeText(tempText, pending.value);
        else if (p.preview)
            error = cancelDraft();
        else
            draft.current = undefined;
        return error;
    }
    /** Ends the draft without storing it: with `p.preview`, previews the stored value; without it,
     *  stores the value that the draft started from. Returns the error to show, if any. */
    function cancelDraft(): Message | undefined {
        const d = draft.current;
        let error: Message | undefined;
        draft.current = undefined;
        if (d && isEditable && p.preview)
            p.preview(p.value.get(), false, p);
        else if (d && isEditable)
            error = trySet(d.original);
        return error;
    }
    /** Gets the value that `p.preview` previewed to store later, unless the value changed elsewhere
     *  since then. */
    function getPending(): { value: T } | undefined {
        const d = draft.current;
        return d?.pending && isCurrent(d) ? d.pending : undefined;
    }
    function getShownValue(): T {
        const pending = getPending();
        return pending ? pending.value : p.value.get();
    }
    /** Whether the stored value is still the one that a draft started from. */
    function isCurrent(d: Draft<T>): boolean {
        return equals(d.original, p.value.get());
    }
    function getErrorOf(result: T | Error): Message | undefined {
        return result instanceof Error ? getThrownMessage(result) : undefined;
    }
}

/** What `useNumberEditing` gives a number box. */
export interface NumberEditLogic<T extends number | undefined = number> extends TextEditLogic<T> {
    /** Adds `steps` times the step to the value shown, within `min` and `max`. Heads call it for
     *  ArrowUp and ArrowDown (which `onKey` already handles) and step buttons. With `isHeld`, as
     *  for a button held down, previews the result (see `preview`) until `commit`. */
    stepBy(steps: number, isHeld?: boolean): void;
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
    /** Whether the value shown is undefined, which a Slider shows by having no thumb. */
    isBlank: boolean;
    /** The unit's suffix (or the `unit` text), to show after the box; undefined if `hideUnit`. */
    unitText: string | undefined;
    /** The value as text, with its unit; '' if `isBlank`. */
    valueText: string;
}

/** Number editing: parses typed numbers in the user's locale (see `parseNumericInput`),
 *  converts between the holder's units and a `Unit`, checks `min`, `max` and `integer`, shows
 *  digit grouping except while editing, and steps the value with arrow keys. */
export function useNumberEditing<T extends number | undefined>(p: NumberEditorProps<T>, locale?: string)
    : NumberEditLogic<T> {
    const unit = p.unit instanceof Unit ? p.unit : undefined;
    const decimals = p.decimals ?? unit?.decimals;
    const dr = p.displayRange;
    const min = dr?.min !== undefined ? (unit ? unit.toBase(dr.min) : dr.min) : p.min;
    const max = dr?.max !== undefined ? (unit ? unit.toBase(dr.max) : dr.max) : p.max;
    const step = dr?.step !== undefined ? (unit ? dr.step / unit.factor : dr.step)
        : (p.step ?? (unit ? 1 / unit.factor : 1));
    const hasStep = p.step !== undefined || dr?.step !== undefined;
    const unitText = p.hideUnit ? undefined : unit ? unit.suffix : typeof p.unit === 'string' ? p.unit : undefined;
    const editing = useTextEditing<T>({
        ...p,
        parse: parseNumberText,
        stringify: value => formatValue(value, true),
    }, { stringifyForEditing: value => formatValue(value, false) });
    const stepBy = (steps: number, isHeld?: boolean) => {
        const stepped = Number(((editing.getShownValue() ?? min ?? 0) + steps * step).toPrecision(12));
        const result = checkNumber(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, stepped)));
        if (isHeld)
            editing.preview(result);
        else
            editing.store(result);
    };
    return {
        ...editing,
        stepBy,
        min,
        max,
        step,
        hasStep,
        check: checkNumber,
        isBlank: editing.getShownValue() === undefined,
        unitText,
        valueText: editing.text && unitText ? editing.text + ' ' + unitText : editing.text,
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
        const shown = parseNumericInput(stripUnit(text), locale);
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

/** Gets where the value of a Slider is on its track, from 0 to 1 (0 if it is blank). */
export function getSliderFraction({ min = 0, max = 100, ...editing }: NumberEditLogic<number | undefined>): number {
    return max > min ? clamp(((editing.getShownValue() ?? min) - min) / (max - min), 0, 1) : 0;
}

/** Gets the `render` of a Slider's frame, which adds what the frame does not know. */
export function getSliderRender({ render }: Pick<SliderProps, 'render'>, editing: NumberEditLogic<number | undefined>)
    : FieldEditorFrameProps['render'] {
    return render && (pieces => render({ ...pieces, fraction: editing.isBlank ? undefined : getSliderFraction(editing) }));
}

/** Gets the value at `fraction` (0 to 1) of a slider's track, from `min` to `max`: a whole number
 *  of `step`s from `min`, but no more than `max`. */
export function getSliderValue(fraction: number, min: number, max: number, step: number): number {
    const range = max - min, exact = clamp(fraction, 0, 1) * range;
    // Decimal steps such as 0.1 must divide an exact endpoint without floating-point noise
    const lastStep = step > 0 ? Math.floor(Number((range / step).toPrecision(12))) : 0;
    const offset = step > 0 ? Math.min(lastStep, Math.round(exact / step)) * step : exact;
    return Math.min(max, Number((min + offset).toPrecision(12)));
}

/** The options of an editor that shows them all and lets the user choose one. */
export interface ChoiceLogic {
    /** What to show, in order: the "(None)" option if there is one (see `NoneOptionProps`), then the
     *  options in `list`. */
    rows: ChoiceRow[];
    /** The index in `rows` of the current value, or -1. */
    selectedIndex: number;
}

/** An option of an editor that shows them all, or the "(None)" option. */
export interface ChoiceRow {
    /** For React, unique among the rows. */
    key: string;
    label: ReactNode;
    /** Stores the option (see `setEditorValue`). */
    choose(): void;
}

/** Gets the options to show, and finds the selected one. */
export function getChoice<T>(p: ChoiceEditorProps<T> & { noneLabel?: ReactNode; noneValue?: T }): ChoiceLogic {
    const value = p.value.get();
    // `NoneOptionProps` requires a `noneValue` if T excludes undefined
    const none = p.noneValue as T, hasNone = hasNoneOption(p);
    const options = hasNone ? [none, ...p.list] : p.list;
    return {
        rows: [
            ...hasNone ? [getRow('none', getNoneLabel(p), none)] : [],
            ...p.list.map((option, i) => getRow('option ' + getOptionKey(p, i), getOptionLabel(p, option), option)),
        ],
        selectedIndex: options.findIndex(option => areOptionsEqual(p, option, value)),
    };

    function getRow(key: string, label: ReactNode, option: T): ChoiceRow {
        return { key, label, choose: () => setEditorValue(p, option) };
    }
}

/** Whether a list has a "(None)" option (see `NoneOptionProps`). */
export function hasNoneOption(p: { noneLabel?: ReactNode; noneValue?: unknown }): boolean {
    return p.noneLabel !== undefined || p.noneValue !== undefined;
}

/** Gets the label of a "(None)" option (see `NoneOptionProps`). */
export function getNoneLabel(p: { noneLabel?: ReactNode }): ReactNode {
    return p.noneLabel ?? t('(None)');
}

/** Converts a value to text with `stringify`, or else with `String` (null and undefined become ''). */
export function stringifyValue<T>(p: Pick<ParsedTextEntryProps<T>, 'stringify'>, value: T): string {
    return p.stringify ? p.stringify(value) : value == null ? '' : String(value);
}

/** Gets the key of option number `index`: from `getKey`, or else the index. */
export function getOptionKey<T>(p: Pick<ChoiceEditorProps<T>, 'list' | 'getKey'>, index: number): string {
    return p.getKey ? p.getKey(p.list[index], index) : String(index);
}

/** Compares two option values using `p.equals` if given, or `Object.is` otherwise.
 *  Identical values match without calling `equals`, and `undefined` only matches `undefined`. */
export function areOptionsEqual<T>(p: Pick<ChoiceEditorProps<T>, 'equals'>, a: T, b: T): boolean {
    if (Object.is(a, b))
        return true;
    return !!p.equals && a !== undefined && b !== undefined && p.equals(a, b);
}

/** Gets the label of an option: from `getLabel`, or else the option as a string. */
export function getOptionLabel<T>(p: Pick<ChoiceEditorProps<T>, 'getLabel'>, option: T): ReactNode {
    return p.getLabel ? p.getLabel(option) : String(option);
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
    const context = useContext(ReadOnlyContext), holder = p.selection ?? p.value;
    return (p.readOnly ?? context) || !!holder && !holder.set;
}
