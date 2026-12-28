import { t } from '@loyc/hydral';
import { m, type NumberBoxProps, reactive, type SliderProps, type StepperButtonsProps } from '@loyc/hydral/react';
import {
    type ClearingLogic, getClearing, getSliderRender, getStepsForKey, type NumberEditLogic, StepperDrawing, useField,
    useNumberEditing,
} from '@loyc/hydral/impl';
import { useEffect, useLayoutEffect, useRef, type ChangeEvent, type KeyboardEvent, type PointerEvent } from 'react';

import { blankSliderCss, framedEditorCss, numberBoxCss, sliderCss, stepperCss } from '../css/defaultCss.js';
import { getFieldFrameProps } from '../panels/FieldEditorFrame.js';
import { installCss, mergeProps, partClass, useWidgetStyle } from '../css/styling.js';
import { renderUnit } from './TextBox.js';
import { getControlAttributes, getTextEvents } from '../hooks/editorAttributes.js';

/** A text box for numbers. Arrow keys step the value, and so does an `m.StepperButtons` after the
 *  box when `step` or `displayRange.step` is given. The unit, if any, follows the `<input>` in a
 *  part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    installCss(framedEditorCss, numberBoxCss);
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('NumberBox', p, field)}>
            <input type="text" inputMode="decimal" {...p.htmlInput}
                   {...getControlAttributes(p, field)} {...getTextEvents(editing, p.htmlInput)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {renderUnit(editing.unitText)}
            {editing.hasStep &&
                <m.StepperButtons stepBy={editing.stepBy} onRelease={editing.commit} disabled={!field.editable}/>}
        </m.FieldEditorFrame>
    );
});

/** A stepper split diagonally into an increase and a decrease button (see `StepperDrawing`). As a
 *  `control`, it is a focusable `role="spinbutton"` that ArrowUp and ArrowDown step. Pressing it
 *  leaves the focus where it was (or focuses it, as a control), so that pressing it does not end
 *  the editing of a NumberBox's text. */
export const StepperButtons = reactive(function StepperButtons(p: StepperButtonsProps) {
    installCss(stepperCss);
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
            <StepperDrawing stepBy={p.stepBy} onRelease={p.onRelease} disabled={p.disabled}/>
        </span>
    );
});

/** A slider for numbers between `min` (0 by default) and `max` (100 by default). The value is shown
 *  as text (see `FieldEditorFrameProps.shownValue`), with a × that clears it if `blank` is given, as Delete
 *  and Backspace do. Escape cancels a drag. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    installCss(sliderCss, blankSliderCss);
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    const clearing = getClearing(p, editing, field);
    const drag = useRangeDrag(editing, min, !!p.preview, clearing);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Slider', p, field)}
                            shownValue={<>{editing.valueText}{clearing.button}</>} render={getSliderRender(p, editing)}>
            <input type="range" {...mergeProps(p.htmlInput, {}, drag)} {...getControlAttributes(p, field)}
                   className={partClass('input')} min={min} max={max} step={editing.step}
                   value={editing.getShownValue() ?? min} data-state={editing.isBlank ? 'blank' : undefined}
                   aria-valuetext={editing.isBlank ? t('(None)') : undefined}
                   disabled={!field.editable} autoFocus={p.autoFocus}/>
        </m.FieldEditorFrame>
    );
});

/** Handlers for a range `<input>`: the values that it reports while the pointer is down are
 *  previewed (see `NumberEditLogic.preview`) and stored when the pointer comes up, anywhere; Escape
 *  or a `pointercancel` cancels the drag. Other values, as from arrow keys, are stored at once.
 *  `clearing` handles keys while there is no drag. */
function useRangeDrag<T extends number | undefined>(editing: NumberEditLogic<T>, min: number, hasPreview: boolean,
                                                    clearing: ClearingLogic) {
    /** A drag in progress, which Escape may have cancelled. */
    const drag = useRef<'dragging' | 'cancelled' | undefined>(undefined);
    const latest = useRef({ editing, min, hasPreview });
    latest.current = { editing, min, hasPreview };
    const end = useRef(endDrag).current;
    useEffect(() => () => end(), [end]);
    return {
        onPointerDown(e: PointerEvent) {
            // Another button opens a menu, after which there may be no `pointerup`
            if (!e.button) {
                drag.current = 'dragging';
                for (const type of endEvents)
                    window.addEventListener(type, end);
            }
        },
        onChange(e: ChangeEvent<HTMLInputElement>) {
            const value = editing.check(Number(e.target.value));
            // An arrow key pressed during a drag is previewed like the drag, not stored at once:
            // the range input's change event does not say whether a key or the pointer caused it
            if (drag.current === 'dragging')
                editing.preview(value);
            else if (!drag.current)
                editing.store(value);
        },
        onKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape' && drag.current === 'dragging') {
                drag.current = 'cancelled';
                editing.revert();
                e.preventDefault();
            } else if (!drag.current)
                clearing.onKeyDown(e);
        },
    };

    function endDrag(e?: Event) {
        for (const type of endEvents)
            window.removeEventListener(type, end);
        if (drag.current === 'dragging') {
            const { editing, min, hasPreview } = latest.current;
            // The browser reports no change if the user picks `min`, where a blank input's thumb is
            if (e?.type === 'pointerup' && editing.isBlank)
                editing.store(editing.check(min));
            else if (e?.type === 'pointerup')
                editing.commit();
            else if (e || hasPreview)
                editing.revert();
        }
        drag.current = undefined;
    }
}

const endEvents = ['pointerup', 'pointercancel'] as const;
