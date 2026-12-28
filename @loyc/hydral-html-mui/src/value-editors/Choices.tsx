import {
    type ArrangedChoiceProps, type BooleanEditorProps, c, type CheckBoxGroupProps, type CheckBoxProps, type ChoicePieces,
    m, type RadioGroupProps, reactive,
    type SegmentedControlProps, type SelectProps, type SwitchProps, type ToggleButtonsProps,
} from '@loyc/hydral/react';
import {
    areOptionsEqual, type FieldLogic, getChoice, getMultiChoice, getOptionKey, getSelectRowKey, getSelectRows,
    isSearchable, useBoolEditor, useEditorAction, useField,
} from '@loyc/hydral/impl';
import {
    getControlAttributes, getFieldFrameProps, getGroupAttributes, getSelectRowLabel, getSelectRowText,
    getWrappingRowIndex, isFromButton, SelectList, useDropDownSelect,
} from '@loyc/hydral-html';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import type { InputBaseComponentProps } from '@mui/material/InputBase';
import MuiNativeSelect from '@mui/material/NativeSelect';
import Radio from '@mui/material/Radio';
import MuiRadioGroup from '@mui/material/RadioGroup';
import { styled } from '@mui/material/styles';
import MuiSwitch from '@mui/material/Switch';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { mergeSlotProps } from '@mui/material/utils';
import {
    forwardRef, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactElement, type ReactNode,
} from 'react';

import { getLabelPlacement } from '../basics/getLabelPlacement.js';
import { getInputProps } from '../hooks/inputProps.js';
import { Input } from './Input.js';
import { ArrowDropDownIcon } from '../css/icons.js';

/** A MUI `Checkbox`. With its label on the border (the default) or `labelAfter`, the label follows
 *  the box in a `FormControlLabel` (class `h-check`), as in MUI's forms; otherwise it goes where
 *  other editors' labels go. */
export const CheckBox = reactive(function CheckBox(p: CheckBoxProps) {
    const { editing, field, checked } = useBoolEditor(p);
    return renderBoolField('CheckBox', p, field, checked,
        <Checkbox size="small" checked={checked} disabled={!field.editable} autoFocus={p.autoFocus} {...p.muiCheckbox}
                  onChange={e => editing.set(e.target.checked)}
                  slotProps={{
                      ...p.muiCheckbox?.slotProps,
                      input: mergeSlotProps(p.muiCheckbox?.slotProps?.input,
                                            { ...p.htmlInput, ...getControlAttributes(p, field) }),
                  }}/>);
});

/** A MUI `Switch`, whose `<input>` has the role `switch`. Its label goes where a CheckBox's goes. */
export const Switch = reactive(function Switch(p: SwitchProps) {
    const { editing, field, checked } = useBoolEditor(p);
    return renderBoolField('Switch', p, field, checked,
        <MuiSwitch size="small" checked={checked} disabled={!field.editable} autoFocus={p.autoFocus} {...p.muiSwitch}
                   onChange={e => editing.set(e.target.checked)}
                   slotProps={{
                       ...p.muiSwitch?.slotProps,
                       input: mergeSlotProps(p.muiSwitch?.slotProps?.input, {
                           ...p.htmlInput, role: 'switch', 'aria-checked': checked, ...getControlAttributes(p, field),
                       }),
                   }}/>);
});

/** A MUI `RadioGroup` in a row, of `FormControlLabel`s (class `h-option`) with a `Radio` each. */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getChoice(p);
    const options = choice.rows.map((row, i) =>
        <FormControlLabel key={row.key} value={String(i)} className="h-option"
                          label={row.label} disabled={!field.editable}
                          control={<Radio size="small"
                                          autoFocus={p.autoFocus && i === Math.max(0, choice.selectedIndex)}/>}/>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('RadioGroup', p, field)}>
            <MuiRadioGroup {...getGroupAttributes(p, field)} {...getLayout(p)} name={field.controlId} className="h-options"
                           value={choice.selectedIndex >= 0 ? String(choice.selectedIndex) : ''}
                           onChange={e => editing.change(choice.rows[Number(e.target.value)].choose)}>
                {p.render ? p.render({ options, isChosen: i => i === choice.selectedIndex }) : options}
            </MuiRadioGroup>
        </m.FieldEditorFrame>
    );
});

/** Gets the props that lay out a MUI form group in a row, or as a column as wide as the control for
 *  what `render` returns. */
function getLayout(p: ArrangedChoiceProps) {
    return p.render ? { sx: arrangedSx } : { row: true };
}
const arrangedSx = { flex: '1 1 auto', display: 'flex', flexDirection: 'column', flexWrap: 'nowrap', minWidth: 0 };

/** A MUI `ToggleButtonGroup` of which one button is pressed, like radio buttons (each has the role
 *  `radio`). Arrow keys move the choice. */
export const SegmentedControl = reactive(function SegmentedControl<T>(p: SegmentedControlProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getChoice(p);
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);
    // Only the chosen button (or the first) is in the tab order; arrow keys move between them
    const focusable = Math.max(0, choice.selectedIndex);
    const isChosen = (i: number) => i === choice.selectedIndex;
    const options = choice.rows.map((row, i) =>
        <ToggleButton key={row.key} value={i} ref={b => { buttons.current[i] = b; }} className="h-option"
                      size="small" disabled={!field.editable} role="radio" aria-pressed={undefined} aria-checked={isChosen(i)} selected={isChosen(i)}
                      tabIndex={i === focusable ? 0 : -1} autoFocus={p.autoFocus && i === focusable}
                      onClick={() => editing.change(row.choose)}>
            {row.label}
        </ToggleButton>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('SegmentedControl', p, field)}>
            <ButtonGroup exclusive role="radiogroup" {...getGroupAttributes(p, field)} onKeyDown={onKeyDown}
                         render={p.render} options={options} isChosen={isChosen}/>
        </m.FieldEditorFrame>
    );

    function onKeyDown(e: KeyboardEvent) {
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        const count = choice.rows.length;
        if (delta && field.editable && count && isFromButton(e, buttons.current)) {
            e.preventDefault();
            const next = (Math.max(0, choice.selectedIndex) + delta + count) % count;
            editing.change(choice.rows[next].choose);
            buttons.current[next]?.focus();
        }
    }
});

/** A row of `FormControlLabel`s (class `h-option`) with a MUI `Checkbox` each, in a `FormGroup` with
 *  the role `group`. */
export const CheckBoxGroup = reactive(function CheckBoxGroup<T>(p: CheckBoxGroupProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getMultiChoice(p);
    const options = p.list.map((option, i) =>
        <FormControlLabel key={getOptionKey(p, i)} className="h-option" label={choice.getLabel(option)}
                          disabled={!field.editable}
                          control={<Checkbox size="small" checked={choice.isChosen(i)} autoFocus={p.autoFocus && i === 0}
                                             onChange={() => editing.change(() => choice.toggle(i))}/>}/>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('CheckBoxGroup', p, field)}>
            <FormGroup role="group" {...getGroupAttributes(p, field)} {...getLayout(p)} className="h-options">
                {p.render ? p.render({ options, isChosen: choice.isChosen }) : options}
            </FormGroup>
        </m.FieldEditorFrame>
    );
});

/** A MUI `ToggleButtonGroup` of which any number of buttons can be pressed. Only one button is in
 *  the tab order; arrow keys move the focus between them, and Space or Enter presses or releases
 *  one. */
export const ToggleButtons = reactive(function ToggleButtons<T>(p: ToggleButtonsProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getMultiChoice(p);
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);
    const [focusedIndex, setFocusedIndex] = useState(0);
    const focusable = Math.min(focusedIndex, p.list.length - 1);
    const options = p.list.map((option, i) =>
        <ToggleButton key={getOptionKey(p, i)} value={i} ref={b => { buttons.current[i] = b; }} className="h-option"
                      size="small" disabled={!field.editable} selected={choice.isChosen(i)} tabIndex={i === focusable ? 0 : -1}
                      autoFocus={p.autoFocus && i === focusable} onFocus={() => setFocusedIndex(i)}
                      onClick={() => editing.change(() => choice.toggle(i))}>
            {choice.getLabel(option)}
        </ToggleButton>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ToggleButtons', p, field)}>
            <ButtonGroup {...getGroupAttributes(p, field)} onKeyDown={onKeyDown}
                         render={p.render} options={options} isChosen={choice.isChosen}/>
        </m.FieldEditorFrame>
    );

    function onKeyDown(e: KeyboardEvent) {
        const target = getWrappingRowIndex(e, focusable, p.list.length);
        if (target !== undefined && isFromButton(e, buttons.current)) {
            e.preventDefault();
            buttons.current[target]?.focus();
        }
    }
});

/** The joined buttons of a SegmentedControl or ToggleButtons, in a `ToggleButtonGroup`, or what
 *  `render` makes of them, in a plain group: a `ToggleButtonGroup` joins whatever its children are,
 *  and handles the arrow keys of other widgets among them, such as a TextBox. */
function ButtonGroup({ render, options, isChosen, exclusive, role = 'group', ...p }: ArrangedChoiceProps & ChoicePieces
    & Omit<ComponentProps<'div'>, 'color' | 'onChange'> & { exclusive?: boolean }) {
    return render
        ? <FormGroup {...p} role={role} className="h-options" sx={arrangedSx}>{render({ options, isChosen })}</FormGroup>
        : <ToggleButtonGroup {...p} role={role} exclusive={exclusive} size="small" className="h-options">
            {options}
        </ToggleButtonGroup>;
}

/** A drop-down list. A searchable Select (by default, one with more than 20 options) is a
 *  `DropDownSelect`; otherwise it is a `NativeSelect`, unless `htmlNative` says otherwise. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    return (p.htmlNative ?? !isSearchable(p)) ? <NativeSelect {...p}/> : <DropDownSelect {...p}/>;
});

/** A MUI `NativeSelect` in a themed `Input`: a native `<select>`, whose options are the rows of
 *  `getSelectRows`, so if the value is not among the options, it is shown as an extra option. */
export const NativeSelect = reactive(function NativeSelect<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const rows = getSelectRows(p, '');
    const value = p.value.get();
    const chosen = rows.findIndex(row => areOptionsEqual(p, row.value, value));
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Select', p, field)}>
            <MuiNativeSelect input={<Input {...getInputProps('Select', p, field)}
                                  disabled={!field.editable}/>}
                             value={chosen < 0 ? '' : String(chosen)}
                             onChange={e => editing.set(rows[Number(e.target.value)].value)}
                             inputProps={{ ...p.htmlSelect, ...getControlAttributes(p, field) }}>
                {chosen < 0 && <option value="" disabled/>}
                {rows.map((row, i) =>
                    <option key={getSelectRowKey(p, row)} value={String(i)} disabled={row.kind === 'unlisted'}>
                        {getSelectRowText(p, row)}
                    </option>)}
            </MuiNativeSelect>
        </m.FieldEditorFrame>
    );
});

/** A Select whose options appear in a drop-down list (see the HTML head's `DropDownSelect`), under
 *  a themed `Input` whose input is a picker (role `combobox`) that shows the chosen option. The
 *  list's `c.Popup` holds the HTML head's `SelectList`: an `e.TextBox` to search with and an
 *  `e.ListBox`. */
export const DropDownSelect = reactive(function DropDownSelect<T>(p: SelectProps<T>) {
    const select = useDropDownSelect(p);
    const { ref, disabled: _, autoFocus, ...picker } = select.pickerProps;
    return (
        <m.FieldEditorFrame {...select.frameProps}>
            <Input {...getInputProps('Select', p, select.field,
                                    <ArrowDropDownIcon className="h-arrow" sx={arrowSx}/>)}
                   disabled={!select.field.editable} value={select.chosen ? 'chosen' : ''}
                   inputComponent={SelectPicker} inputRef={ref} autoFocus={autoFocus}
                   inputProps={{
                       ...picker, label: select.chosen && getSelectRowLabel(p, select.chosen),
                       // A label's `for` cannot name a <div>
                       'aria-labelledby': getGroupAttributes(p, select.field)['aria-labelledby'],
                   }}/>
            <c.Popup {...select.popupProps}>
                <SelectList {...select.listProps}/>
            </c.Popup>
        </m.FieldEditorFrame>
    );
});

/** The input of a DropDownSelect's `Input`, which `InputBase` styles as its input: an
 *  element (part `picker`) that shows the chosen option's `label`. It takes the focus. */
const SelectPicker = forwardRef<HTMLDivElement, InputBaseComponentProps>(function SelectPicker(props, ref) {
    const {
        label, value: _value, defaultValue: _defaultValue, onChange: _onChange, readOnly: _readOnly, type: _type,
        rows: _rows, required: _required, disabled, autoFocus, onClick, onKeyDown, className, ...rest
    } = props;
    const element = useRef<HTMLDivElement | null>(null);
    useLayoutEffect(() => {
        if (autoFocus)
            element.current?.focus();
    }, []);
    return (
        <Picker {...rest} ref={div => {
                    element.current = div;
                    if (typeof ref === 'function')
                        ref(div);
                    else if (ref)
                        ref.current = div;
                }}
                className={`${className ?? ''} h-picker`} tabIndex={disabled ? -1 : 0}
                aria-disabled={disabled || undefined} onClick={disabled ? undefined : onClick}
                onKeyDown={disabled ? undefined : onKeyDown}>
            {label as ReactNode}
        </Picker>
    );
});

const Picker = styled('div')({
    // As MUI's Select shows its value
    '&&': { minHeight: '1.4375em', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' },
    cursor: 'pointer',
    userSelect: 'none',
});

const arrowSx = { color: 'action.active', mr: -0.75, pointerEvents: 'none' };

function renderBoolField(type: string, p: BooleanEditorProps, field: FieldLogic, checked: boolean,
                         control: ReactElement) {
    const placement = getLabelPlacement(field);
    const isLabelAfter = p.label !== undefined && placement !== 'none' && (p.labelAfter || placement === 'border');
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)} label={isLabelAfter ? undefined : p.label}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            {isLabelAfter
                ? <FormControlLabel className="h-check" label={p.label} disabled={!field.editable} sx={{ mr: 0 }}
                                    control={control}/>
                : control}
        </m.FieldEditorFrame>
    );
}
