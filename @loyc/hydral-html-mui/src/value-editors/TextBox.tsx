import { t } from '@loyc/hydral';
import {
    m, type NumberBoxProps, reactive, type SliderProps, type TextAreaProps, type TextBoxProps,
} from '@loyc/hydral/react';
import {
    getClearing, getSliderRender, useField, useNumberEditing, usePasswordReveal, useTextEditing,
} from '@loyc/hydral/impl';
import {
    getControlAttributes, getFieldFrameProps, getTextEvents, getTextInputAttributes, installCss, noRevealButtonCss,
} from '@loyc/hydral-html';
import InputAdornment from '@mui/material/InputAdornment';
import MuiSlider from '@mui/material/Slider';
import { mergeSlotProps } from '@mui/material/utils';
import { useRef, type KeyboardEvent } from 'react';

import { getInputProps, renderInputAdornment } from '../hooks/inputProps.js';
import { Input } from './Input.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`):
 *  a themed `Input`, whose `unit` follows the text in an end adornment, and a password box's
 *  button that shows its text follows `atEnd` (see `usePasswordReveal`). */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    installCss(noRevealButtonCss);
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const reveal = usePasswordReveal(p);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('TextBox', p, field)}>
            <Input {...getInputProps('TextBox', { ...p, atEnd: reveal.atEnd }, field,
                                    renderInputAdornment('end', p.unit))}
                   value={editing.text} placeholder={p.placeholder} {...p.muiInput}
                   inputProps={{
                       ...getTextInputAttributes(p, reveal), ...p.htmlInput, ...getControlAttributes(p, field),
                       ...getTextEvents(editing, p.htmlInput),
                   }}/>
        </m.FieldEditorFrame>
    );
});

/** A multi-line text box: a themed `Input` that grows with its text, from three lines. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    const editing = useTextEditing(p, { multiline: true });
    const field = useField(p, editing.error);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('TextArea', p, field)}>
            <Input {...getInputProps('TextArea', p, field)} multiline minRows={3}
                   value={editing.text} placeholder={p.placeholder} {...p.muiInput}
                   inputProps={{
                       ...p.htmlTextArea, ...getControlAttributes(p, field),
                       ...getTextEvents(editing, p.htmlTextArea),
                   }}/>
        </m.FieldEditorFrame>
    );
});

/** A text box for numbers: a themed `Input` whose end adornments are the unit and, when
 *  `step` or `displayRange.step` is given, an `m.StepperButtons`. Arrow keys step the value too. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const end = <>
        {renderInputAdornment('end', editing.unitText)}
        {editing.hasStep &&
            <InputAdornment position="end" className="h-stepper"
                            sx={{ mr: -1, height: 'auto', '& > .h-StepperButtons': { width: 28, height: 28 } }}>
                <m.StepperButtons stepBy={editing.stepBy} onRelease={editing.commit} disabled={!field.editable}/>
            </InputAdornment>}
    </>;
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('NumberBox', p, field)}>
            <Input {...getInputProps('NumberBox', p, field, end)} value={editing.text}
                   placeholder={p.placeholder} {...p.muiInput}
                   inputProps={{
                       inputMode: 'decimal', ...p.htmlInput, ...getControlAttributes(p, field),
                       ...getTextEvents(editing, p.htmlInput),
                   }}/>
        </m.FieldEditorFrame>
    );
});

/** A MUI `Slider` for numbers between `min` (0 by default) and `max` (100 by default). The value is
 *  shown as text (see `FieldEditorFrameProps.shownValue`), with a × that clears it if `blank` is given, as
 *  Delete and Backspace do. Escape cancels a drag. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    /** A drag in progress, which Escape may have cancelled. */
    const drag = useRef<'dragging' | 'cancelled' | undefined>(undefined);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    const clearing = getClearing(p, editing, field);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Slider', p, field)}
                            shownValue={<>{editing.valueText}{clearing.button}</>} render={getSliderRender(p, editing)}>
            <MuiSlider size="small" value={editing.getShownValue() ?? min} min={min} max={max} step={editing.step}
                       disabled={!field.editable} sx={{ mx: 1 }} {...p.muiSlider}
                       onChange={(e, value) => {
                           const checked = editing.check(typeof value === 'number' ? value : value[0]);
                           // Pointer events drag the thumb; others, such as keys, store at once
                           if (/^(pointer|mouse|touch)/.test(e.type) && drag.current !== 'cancelled') {
                               drag.current = 'dragging';
                               editing.preview(checked);
                           } else if (drag.current !== 'cancelled') {
                               editing.store(checked);
                           }
                       }}
                       onChangeCommitted={(_, value) => {
                           if (drag.current === 'dragging')
                               editing.commit();
                           // MUI reports no change if the user picks `min`, where a blank slider's thumb is
                           else if (editing.isBlank && !drag.current)
                               editing.store(editing.check(Number(value)));
                           drag.current = undefined;
                       }}
                       slotProps={{
                           ...p.muiSlider?.slotProps,
                           // Not hidden, since the thumb holds the <input> and shows the focus
                           ...editing.isBlank && {
                               thumb: mergeSlotProps(p.muiSlider?.slotProps?.thumb,
                                                     { style: { backgroundColor: 'transparent' } }),
                           },
                           input: mergeSlotProps(p.muiSlider?.slotProps?.input,
                                                 { ...p.htmlInput, ...getControlAttributes(p, field),
                                                   ...editing.isBlank && { 'aria-valuetext': t('(None)') },
                                                   autoFocus: p.autoFocus, onKeyDown }),
                       }}/>
        </m.FieldEditorFrame>
    );

    function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        p.htmlInput?.onKeyDown?.(e);
        if (!e.defaultPrevented) {
            if (e.key === 'Escape' && drag.current === 'dragging') {
                drag.current = 'cancelled';
                editing.revert();
                e.preventDefault();
            } else if (!drag.current)
                clearing.onKeyDown(e);
        }
    }
});
