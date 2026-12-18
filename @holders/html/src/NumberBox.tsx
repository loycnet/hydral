import { t } from '@holders/core';
import {
    m, reactive, splitStepperShapes, useField, useNumberEditing, useRepeatWhileHeld, type HeldRepeater,
    type NumberBoxProps, type SliderProps,
} from '@holders/core/react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { getHoldEvents } from './holding.js';
import { partClass } from './styling.js';
import { getTextEvents } from './TextBox.js';

/** A text box for numbers. Arrow keys step the value, and so does the split stepper that appears
 *  when `step` or `displayRange.step` is given (see `splitStepperShapes`): a part named `stepper`
 *  holding two buttons, `up` and `down`, each clipped to its triangle and drawn with the parts
 *  `face`, `highlight`, `shadow` and `glyph`, whose `color` paints them. Holding a button down
 *  repeats its step faster and faster. The unit, if any, follows the `<input>` in a part named
 *  `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const up = useRepeatWhileHeld(count => editing.stepBy(count));
    const down = useRepeatWhileHeld(count => editing.stepBy(-count));
    return (
        <m.Field {...getFieldFrameProps('NumberBox', p, field)}>
            <input type="text" inputMode="decimal" {...p.htmlInput}
                   {...getControlAttributes(p, field)} {...getTextEvents(editing, p.htmlInput)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {editing.unitText && <span className={partClass('unit')}>{editing.unitText}</span>}
            {editing.hasStep &&
                <span className={partClass('stepper')}>
                    {renderStepButton('up', up)}
                    {renderStepButton('down', down)}
                </span>}
        </m.Field>
    );

    // The buttons stay out of the tab order (arrow keys do their job), and pressing one leaves the
    // focus where it was, so that it does not end the editing of the text. The pointer events
    // step; a click steps only when it comes from elsewhere (`detail` 0), e.g. a screen reader.
    function renderStepButton(part: 'up' | 'down', repeater: HeldRepeater) {
        const shapes = splitStepperShapes[part];
        return (
            <button type="button" tabIndex={-1} className={partClass(part)} disabled={!field.editable}
                    aria-label={part === 'up' ? t('Increase') : t('Decrease')} {...getHoldEvents(repeater)}
                    onClick={e => {
                        if (e.detail === 0)
                            editing.stepBy(part === 'up' ? 1 : -1);
                    }}>
                <svg viewBox={splitStepperShapes.viewBox} preserveAspectRatio="none" width="100%" height="100%"
                     style={{ display: 'block' }} aria-hidden>
                    <polygon className={partClass('face')} points={shapes.points} fill="currentColor"/>
                    <polyline className={partClass('highlight')} points={shapes.highlightEdges} {...stroke(2)}/>
                    <polyline className={partClass('shadow')} points={shapes.shadowEdges} {...stroke(2)}/>
                    <path className={partClass('glyph')} d={shapes.glyph} {...stroke(1.5)}/>
                </svg>
            </button>
        );
    }

    function stroke(strokeWidth: number) {
        return { stroke: 'currentColor', strokeWidth, fill: 'none', vectorEffect: 'non-scaling-stroke' } as const;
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
