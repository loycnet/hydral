import {
    m, reactive, useField, useNumberEditing, useTextEditing, type NumberBoxProps, type SliderProps,
    type TextAreaProps, type TextBoxProps,
} from '@loyc/hydra/react';
import { getControlAttributes, getFieldFrameProps, getTextEvents } from '@loyc/hydra-html';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import MuiSlider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import { mergeSlotProps } from '@mui/material/utils';

import { getOutlinedInputProps, renderInputAdornment } from './Field.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`):
 *  a MUI `OutlinedInput`, whose `unit` follows the text in an end adornment. */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    return (
        <m.Field {...getFieldFrameProps('TextBox', p, field)}>
            <OutlinedInput {...getOutlinedInputProps('TextBox', p, field, renderInputAdornment('end', p.unit))}
                           value={editing.text} placeholder={p.placeholder} {...p.muiInput}
                           inputProps={{
                               ...p.htmlInput, ...getControlAttributes(p, field), ...getTextEvents(editing, p.htmlInput),
                           }}/>
        </m.Field>
    );
});

/** A multi-line text box: a MUI `OutlinedInput` that grows with its text, from three lines. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    return (
        <m.Field {...getFieldFrameProps('TextArea', p, field)}>
            <OutlinedInput {...getOutlinedInputProps('TextArea', p, field)} multiline minRows={3}
                           value={editing.text} placeholder={p.placeholder} {...p.muiInput}
                           inputProps={{
                               ...p.htmlTextArea, ...getControlAttributes(p, field),
                               ...getTextEvents(editing, p.htmlTextArea),
                           }}/>
        </m.Field>
    );
});

/** A text box for numbers: a MUI `OutlinedInput` whose end adornments are the unit and, when
 *  `step` or `displayRange.step` is given, an `m.StepperButtons`. Arrow keys step the value too. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const end = <>
        {renderInputAdornment('end', editing.unitText)}
        {editing.hasStep &&
            <InputAdornment position="end" className="h-stepper"
                            sx={{ mr: -1, height: 'auto', '& > .h-StepperButtons': { width: 28, height: 28 } }}>
                <m.StepperButtons stepBy={editing.stepBy} disabled={!field.editable}/>
            </InputAdornment>}
    </>;
    return (
        <m.Field {...getFieldFrameProps('NumberBox', p, field)}>
            <OutlinedInput {...getOutlinedInputProps('NumberBox', p, field, end)} value={editing.text}
                           placeholder={p.placeholder} {...p.muiInput}
                           inputProps={{
                               inputMode: 'decimal', ...p.htmlInput, ...getControlAttributes(p, field),
                               ...getTextEvents(editing, p.htmlInput),
                           }}/>
        </m.Field>
    );
});

/** A MUI `Slider` for numbers between `min` (0 by default) and `max` (100 by default), followed by
 *  the value as text in a part named `value`. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    return (
        <m.Field {...getFieldFrameProps('Slider', p, field)}>
            <MuiSlider size="small" value={p.value.get() ?? min} min={min} max={max} step={editing.step}
                       disabled={!field.editable} sx={{ mx: 1 }} {...p.muiSlider}
                       onChange={(_, value) => editing.store(editing.check(typeof value === 'number' ? value : value[0]))}
                       slotProps={{
                           ...p.muiSlider?.slotProps,
                           input: mergeSlotProps(p.muiSlider?.slotProps?.input,
                                                 { ...p.htmlInput, ...getControlAttributes(p, field),
                                                   autoFocus: p.autoFocus }),
                       }}/>
            <Typography component="span" variant="body2" className="h-value"
                        sx={{ minWidth: '3em', textAlign: 'right', color: 'text.secondary',
                              fontVariantNumeric: 'tabular-nums' }}>
                {editing.text}{editing.unitText && ' ' + editing.unitText}
            </Typography>
        </m.Field>
    );
});
