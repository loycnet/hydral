import { t } from '@loyc/hydral';
import {
    type ElementKeyEvent, type ElementPointerEvent, m, type NumberBoxProps, reactive, type SliderProps,
    type StepperButtonsProps,
} from '@loyc/hydral/react';
import {
    getClearing, getFieldFrameProps, getSliderFraction, getSliderRender, getSliderValue, getStepsForKey, mergeProps,
    useField, useNumberEditing, useRepeatWhileHeld,
} from '@loyc/hydral/impl';
import { useEffect, useRef, useState, type RefObject } from 'react';

import { Box, Text } from '../../host/components.js';
import { CellWidth, type HostNode } from '../../host/nodes.js';
import { getStates, PartText, pickEvents, useFocused, usePart, useWidgetStyle } from '../css/styling.js';
import { renderTextField } from './TextBox.js';

/** A text box for numbers. When `step` or `displayRange.step` is given, an `m.StepperButtons`
 *  after the box steps the value (arrow keys step it in any case). The unit, if any, follows the
 *  TextInput in a part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    return renderTextField('NumberBox', p, editing, field, p.tuiInput, {
        after: <>
            {editing.unitText && <PartText part="unit">{editing.unitText}</PartText>}
            {editing.hasStep &&
                <m.StepperButtons stepBy={editing.stepBy} onRelease={editing.commit} disabled={!field.editable}/>}
        </>,
    });
});

/** Two cells, ▴ (part `up`) and ▾ (part `down`), that step the value while the mouse holds them,
 *  faster and faster (`useRepeatWhileHeld`); the one held has the state `pressed`. As a `control`,
 *  it takes the focus and steps with ArrowUp and ArrowDown, as a spin button. */
export const StepperButtons = reactive(function StepperButtons(p: StepperButtonsProps) {
    const [pressedStep, setPressedStep] = useState<number>();
    const [focused, focusEvents] = useFocused();
    const held = useRef(1);
    const repeater = useRepeatWhileHeld(count => p.stepBy(count * held.current, true));
    const root = useWidgetStyle('StepperButtons', p, getStates({ disabled: p.disabled, focus: focused }));
    const c = p.control, isFocusable = !!c && !p.disabled;
    useEffect(() => {
        if (p.disabled)
            release();
    }, [p.disabled, repeater]);
    const release = () => {
        repeater.stop();
        setPressedStep(undefined);
        if (pressedStep !== undefined)
            p.onRelease?.();
    };
    const renderCell = (part: 'up' | 'down', step: number, glyph: string) => (
        <Text style={root.part(part, pressedStep === step ? ['pressed'] : undefined).style}
              onPointerDown={(e: ElementPointerEvent) => {
                  if (!p.disabled && e.button === 0) {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      held.current = step;
                      setPressedStep(step);
                      repeater.start();
                  }
              }}
              onPointerUp={release} onPointerCancel={release}>{glyph}</Text>
    );
    return (
        <Box id={c?.id ?? p.id} role={c ? 'spinbutton' : undefined} aria-hidden={c ? undefined : true}
             aria-label={c?.label} aria-valuenow={c?.value} aria-valuemin={c?.min} aria-valuemax={c?.max}
             aria-valuetext={c?.valueText} aria-disabled={p.disabled} tabIndex={isFocusable ? 0 : undefined}
             autoFocus={c?.autoFocus} style={root.style}
             {...mergeProps(pickEvents(p), focusEvents, {
                 onKeyDown: (e: ElementKeyEvent) => {
                     const steps = isFocusable ? getStepsForKey(e.key) : 0;
                     if (steps) {
                         p.stepBy(steps);
                         e.preventDefault();
                     }
                 },
             })}>
            {renderCell('up', 1, '▴')}
            {renderCell('down', -1, '▾')}
        </Box>
    );
});

/** A slider for numbers between `min` (0 by default) and `max` (100 by default): a part `input`
 *  (focusable, the control) holding a track drawn as ━ up to the value (part `fill`), the thumb ●
 *  (part `thumb`, with the state `dragging` during a drag) and ─ after it (part `track`). Clicking
 *  the input moves the thumb there, dragging moves it on, in whole `step`s from `min`, and Escape
 *  cancels the drag; arrow keys, Home and End move it too. The value is shown as text (see
 *  `FieldEditorFrameProps.shownValue`), with a × that clears it if `blank` is given, as Delete and
 *  Backspace do. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const [focused, focusEvents] = useFocused();
    const [dragging, setDragging] = useState(false);
    const input = useRef<HostNode>(null);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    const value = editing.getShownValue() ?? min;
    const fraction = getSliderFraction(editing);
    const [width, setWidth] = useState(0);
    const thumbAt = editing.isBlank ? undefined : Math.round(fraction * Math.max(0, width - 1));
    const moveTo = (e: ElementPointerEvent) => {
        const box = input.current!.getContentBox();
        const x = Math.floor(e.clientX / CellWidth) - box.x;
        editing.preview(editing.check(getSliderValue(box.width > 1 ? x / (box.width - 1) : 0, min, max,
                                                     editing.step)));
    };
    const clearing = getClearing(p, editing, field);
    const keySteps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Slider', p, field)}
                            shownValue={<>{editing.valueText}{clearing.button}</>} render={getSliderRender(p, editing)}>
            <SliderInput nodeRef={input} autoFocus={p.autoFocus} id={field.controlId}
                         aria-label={field.labelText} role="slider"
                         aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
                         aria-valuetext={editing.valueText || t('(None)')}
                         aria-disabled={!field.editable} tabIndex={field.editable ? 0 : undefined}
                         focused={focused} width={width} thumbAt={thumbAt} dragging={dragging}
                         onLayout={() => setWidth(input.current?.getContentBox().width ?? 0)}
                         {...focusEvents}
                         onKeyDown={e => {
                             if (!field.editable)
                                 return;
                             if (e.key === 'Escape' && dragging) {
                                 setDragging(false);
                                 editing.revert();
                             } else if (keySteps[e.key] || e.key === 'PageUp' || e.key === 'PageDown')
                                 editing.stepBy((keySteps[e.key] ?? 0) + (e.key === 'PageUp' ? 10 : e.key === 'PageDown' ? -10 : 0));
                             else if (e.key === 'Home' || e.key === 'End')
                                 editing.store(editing.check(e.key === 'Home' ? min : max));
                             else {
                                 if (!dragging)
                                     clearing.onKeyDown(e);
                                 return;
                             }
                             e.preventDefault();
                         }}
                         onPointerDown={e => {
                             if (field.editable && e.button === 0) {
                                 e.currentTarget.setPointerCapture(e.pointerId);
                                 setDragging(true);
                                 moveTo(e);
                             }
                         }}
                         onPointerMove={e => {
                             if (dragging)
                                 moveTo(e);
                         }}
                         onPointerUp={() => {
                             setDragging(false);
                             editing.commit();
                         }}/>
        </m.FieldEditorFrame>
    );
});

function SliderInput({ nodeRef, focused, width, thumbAt, dragging, ...p }: Parameters<typeof Box>[0] & {
    nodeRef: RefObject<HostNode | null>; focused: boolean; width: number; thumbAt?: number; dragging: boolean;
}) {
    const input = usePart('input', focused ? ['focus'] : undefined);
    return (
        <Box {...p} ref={nodeRef} style={input.style}>
            <Text style={{ whiteSpace: 'nowrap' }}>
                {thumbAt !== undefined && <>
                    <Text style={input.part('fill').style}>{'━'.repeat(thumbAt)}</Text>
                    <Text style={input.part('thumb', dragging ? ['dragging'] : undefined).style}>●</Text>
                </>}
                <Text style={input.part('track').style}>{'─'.repeat(Math.max(0, width - (thumbAt ?? -1) - 1))}</Text>
            </Text>
        </Box>
    );
}
