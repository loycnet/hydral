import {
    getStepsForKey, m, reactive, StepperDrawing, useField, useNumberEditing, type FullStepperButtonsProps,
    type NumberBoxProps, type SliderProps,
} from '@holders/core/react';
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { mergeProps, partClass, useWidgetStyle } from './styling.js';
import { getTextEvents, renderUnit } from './TextBox.js';

/** A text box for numbers. Arrow keys step the value, and so does an `m.StepperButtons` after the
 *  box when `step` or `displayRange.step` is given. The unit, if any, follows the `<input>` in a
 *  part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    return (
        <m.Field {...getFieldFrameProps('NumberBox', p, field)}>
            <input type="text" inputMode="decimal" {...p.htmlInput}
                   {...getControlAttributes(p, field)} {...getTextEvents(editing, p.htmlInput)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {renderUnit(editing.unitText)}
            {editing.hasStep && <m.StepperButtons stepBy={editing.stepBy} disabled={!field.editable}/>}
        </m.Field>
    );
});

/** A stepper split diagonally into an increase and a decrease button (see `StepperDrawing`). As a
 *  `control`, it is a focusable `role="spinbutton"` that ArrowUp and ArrowDown step. Pressing it
 *  leaves the focus where it was (or focuses it, as a control), so that pressing it does not end
 *  the editing of a NumberBox's text. */
export const StepperButtons = reactive(function StepperButtons(p: FullStepperButtonsProps) {
    const root = useWidgetStyle('StepperButtons', p, p.disabled ? ['disabled'] : undefined);
    const c = p.control, isFocusable = !!c && !p.disabled;
    const controlAttributes = c ? {
        role: 'spinbutton', tabIndex: isFocusable ? 0 : undefined, 'aria-label': c.label, 'aria-valuenow': c.value,
        'aria-valuemin': c.min, 'aria-valuemax': c.max, 'aria-valuetext': c.valueText, 'aria-disabled': p.disabled,
    } : { 'aria-hidden': true };
    const span = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => {
        if (c?.autoFocus)
            span.current?.focus();
    }, []);
    return (
        <span {...mergeProps(undefined, root, {
                  onKeyDown: (e: KeyboardEvent) => {
                      const steps = isFocusable ? getStepsForKey(e.key) : 0;
                      if (steps) {
                          p.stepBy(steps);
                          e.preventDefault();
                      }
                  },
              })} ref={span} id={c?.id ?? p.id} {...controlAttributes}
              onMouseDown={e => {
                  e.preventDefault();
                  if (isFocusable)
                      e.currentTarget.focus();
              }}>
            <StepperDrawing stepBy={p.stepBy} disabled={p.disabled}/>
        </span>
    );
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
