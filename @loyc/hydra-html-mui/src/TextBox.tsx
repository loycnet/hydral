import {
    m, reactive, useField, useNumberEditing, usePasswordReveal, useTextEditing, type NumberBoxProps, type SliderProps,
    type TextAreaProps, type TextBoxProps,
} from '@loyc/hydra/react';
import { getControlAttributes, getFieldFrameProps, getTextEvents, getTextInputAttributes } from '@loyc/hydra-html';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import MuiSlider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import { mergeSlotProps } from '@mui/material/utils';
import { useRef, type KeyboardEvent } from 'react';

import { getOutlinedInputProps, renderInputAdornment } from './Field.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`):
 *  a MUI `OutlinedInput`, whose `unit` follows the text in an end adornment, and a password box's
 *  button that shows its text follows `atEnd` (see `usePasswordReveal`). */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const reveal = usePasswordReveal(p);
    return (
        <m.Field {...getFieldFrameProps('TextBox', p, field)}>
            <OutlinedInput {...getOutlinedInputProps('TextBox', { ...p, atEnd: reveal.atEnd }, field,
                                                     renderInputAdornment('end', p.unit))}
                           value={editing.text} placeholder={p.placeholder} sx={revealSx} {...p.muiInput}
                           inputProps={{
                               ...getTextInputAttributes(p, reveal), ...p.htmlInput, ...getControlAttributes(p, field),
                               ...getTextEvents(editing, p.htmlInput),
                           }}/>
        </m.Field>
    );
});

/** A multi-line text box: a MUI `OutlinedInput` that grows with its text, from three lines. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    const editing = useTextEditing(p, { multiline: true });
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
                <m.StepperButtons stepBy={editing.stepBy} onRelease={editing.commit} disabled={!field.editable}/>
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
 *  the value as text in a part named `value`. Escape cancels a drag. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    /** A drag in progress, which Escape may have cancelled. */
    const drag = useRef<'dragging' | 'cancelled' | undefined>(undefined);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    return (
        <m.Field {...getFieldFrameProps('Slider', p, field)}>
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
                       onChangeCommitted={() => {
                           if (drag.current === 'dragging')
                               editing.commit();
                           drag.current = undefined;
                       }}
                       slotProps={{
                           ...p.muiSlider?.slotProps,
                           input: mergeSlotProps(p.muiSlider?.slotProps?.input,
                                                 { ...p.htmlInput, ...getControlAttributes(p, field),
                                                   autoFocus: p.autoFocus, onKeyDown: cancelDragOnEscape }),
                       }}/>
            <Typography component="span" variant="body2" className="h-value"
                        sx={{ minWidth: '3em', textAlign: 'right', color: 'text.secondary',
                              fontVariantNumeric: 'tabular-nums' }}>
                {editing.text}{editing.unitText && ' ' + editing.unitText}
            </Typography>
        </m.Field>
    );

    function cancelDragOnEscape(e: KeyboardEvent<HTMLInputElement>) {
        p.htmlInput?.onKeyDown?.(e);
        if (e.key === 'Escape' && drag.current === 'dragging' && !e.defaultPrevented) {
            drag.current = 'cancelled';
            editing.revert();
            e.preventDefault();
        }
    }
});

/** Makes the button of a password box look like a MUI `IconButton` (see `TextBox`). */
const revealSx = {
    '& .h-MuiButton.reveal': { minWidth: 0, p: 0.5, mr: -0.5, border: 0, borderRadius: '50%', color: 'action.active' },
};
