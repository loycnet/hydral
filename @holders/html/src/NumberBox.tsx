import { t } from '@holders/core';
import { m, reactive, useField, useNumberEditing, type NumberBoxProps, type SliderProps } from '@holders/core/react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { partClass } from './styling.js';
import { getTextEvents } from './TextBox.js';

/** A text box for numbers. Arrow keys step the value, and so do the up and down buttons that
 *  appear (in a part named `stepper`, with parts `up` and `down`) when `step` or
 *  `displayRange.step` is given. The unit, if any, follows the `<input>` in a part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    return (
        <m.Field {...getFieldFrameProps('NumberBox', p, field)}>
            <input type="text" inputMode="decimal" {...p.htmlInput}
                   {...getControlAttributes(p, field)} {...getTextEvents(editing, p.htmlInput)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {editing.unitText && <span className={partClass('unit')}>{editing.unitText}</span>}
            {editing.hasStep &&
                <span className={partClass('stepper')}>
                    {renderStepButton('up', 1)}
                    {renderStepButton('down', -1)}
                </span>}
        </m.Field>
    );

    // The buttons stay out of the tab order (arrow keys do their job), and pressing one leaves the
    // focus where it was, so that it does not end the editing of the text
    function renderStepButton(part: string, steps: number) {
        return (
            <button type="button" tabIndex={-1} className={partClass(part)} disabled={!field.editable}
                    aria-label={steps > 0 ? t('Increase') : t('Decrease')}
                    onMouseDown={e => e.preventDefault()} onClick={() => editing.stepBy(steps)}>
                {steps > 0 ? '▲' : '▼'}
            </button>
        );
    }
});

/** A slider for numbers between `min` (0 by default) and `max` (100 by default), followed by the
 *  value as text in a part named `value`. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const value = p.value.get();
    const min = editing.min ?? 0, max = editing.max ?? 100;
    return (
        <m.Field {...getFieldFrameProps('Slider', p, field)}>
            <input type="range" {...p.htmlInput} {...getControlAttributes(p, field)} className={partClass('input')}
                   min={min} max={max} step={editing.step} value={value ?? min}
                   disabled={!field.editable} autoFocus={p.autoFocus}
                   onChange={e => editing.store(editing.check(Number(e.target.value)))}/>
            <span className={partClass('value')}>{editing.text}{editing.unitText && ' ' + editing.unitText}</span>
        </m.Field>
    );
});
