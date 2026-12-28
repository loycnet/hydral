import { type Holder, t, Unit } from '@loyc/hydral';
import { m, type NumberBoxProps, reactive, type SliderProps, type StepperButtonsProps } from '@loyc/hydral/react';
import {
    getClearing, getFieldFrameProps, getSliderFraction, getSliderRender, getSliderValue, getStepsForKey, StepperDrawing,
    useDragging, useField, useNumberEditing,
} from '@loyc/hydral/impl';
import { useLayoutEffect, useRef } from 'react';
import { type HostInstance, type KeyDownEvent, type ViewProps } from 'react-native';

import { View } from '../basics/animatable.js';
import { useLayoutSizes } from '../basics/measuring.js';
import { PartText, usePart, useWidgetStyle } from '../css/styling.js';
import { mergeProps, useWidgetEvents } from '../hooks/events.js';
import { renderTextField } from './TextBox.js';
import { getStepActions, useDragResponder } from '../hooks/touch.js';

/** A text box for numbers. When `step` or `displayRange.step` is given, an `m.StepperButtons`
 *  after the box steps the value, and so do the box's screen-reader actions `increment` and
 *  `decrement`. The unit, if any, follows the TextInput in a part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    // iOS's decimal pad has no minus sign
    const minShown = p.displayRange?.min ?? (editing.min === undefined ? undefined
        : p.unit instanceof Unit ? p.unit.toDisplay(editing.min, true) : editing.min);
    const keyboardType = minShown !== undefined && minShown >= 0 ? 'decimal-pad' : 'numbers-and-punctuation';
    const stepActions = editing.hasStep && field.editable && getStepActions(steps => editing.stepBy(steps));
    return renderTextField('NumberBox', p, editing, field, { keyboardType, ...stepActions, ...p.nativeTextInput }, {
        after: <>
            {editing.unitText && <PartText part="unit">{editing.unitText}</PartText>}
            {editing.hasStep &&
                <m.StepperButtons stepBy={editing.stepBy} onRelease={editing.commit} disabled={!field.editable}/>}
        </>,
    });
});

/** A slider for numbers between `min` (0 by default) and `max` (100 by default): a track (part
 *  `track`, holding the part `fill` up to the value) and a thumb (part `thumb`, with the state
 *  `dragging` during a drag), in a part `input` that is tall enough for a finger. A touch on the
 *  input moves the thumb there, and dragging moves it on, in whole `step`s from `min`; if a native
 *  parent such as a ScrollView takes the touch over, the value is restored. The input is an
 *  adjustable control whose screen-reader actions `increment` and `decrement` step the value.
 *  The value is shown as text (see `FieldEditorFrameProps.shownValue`), with a × that clears it if `blank`
 *  is given. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    const value = editing.getShownValue() ?? min;
    const fraction = getSliderFraction(editing);
    const [sizes, onLayoutOf] = useLayoutSizes();
    const width = sizes[0]?.width ?? 0;
    // The thumb's distance in pixels from the start of the input, which dragging changes
    const thumbAt: Holder<number> = {
        get: () => fraction * width,
        set: x => editing.preview(editing.check(getSliderValue(width ? x / width : 0, min, max, editing.step))),
    };
    const dragging = useDragging({
        xValue: thumbAt,
        onStopDrag: cancelled => {
            if (!cancelled)
                editing.commit();
        },
    });
    // A drag starts as if the touch were on the thumb, then moves the thumb to the touch
    const responder = useDragResponder(dragging, field.editable, e => {
        const { pageX, pageY, locationX } = e.nativeEvent;
        dragging.start(pageX - locationX + thumbAt.get(), pageY, editing.revert);
        dragging.move(pageX, pageY);
    });
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Slider', p, field)}
                 shownValue={<>{editing.valueText}{getClearing(p, editing, field).button}</>}
                 render={getSliderRender(p, editing)}>
            <SliderInput {...responder} {...field.editable && getStepActions(steps => editing.stepBy(steps))}
                         nativeID={field.controlId} role="slider" aria-label={field.labelText}
                         aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
                         aria-valuetext={editing.valueText || t('(None)')}
                         aria-disabled={!field.editable} onLayout={onLayoutOf(0)}
                         thumbAt={thumbAt.get()} isBlank={editing.isBlank}
                         thumbStates={dragging.isDragging ? ['dragging'] : []}/>
        </m.FieldEditorFrame>
    );
});

// The track and the thumb ignore touches, so that the input gets them, with locations relative to
// the input
function SliderInput({ thumbAt, isBlank, thumbStates, ...p }: ViewProps & {
    thumbAt: number; isBlank: boolean; thumbStates: string[];
}) {
    const input = usePart('input'), track = input.part('track'), fill = track.part('fill');
    const thumb = input.part('thumb', thumbStates);
    const thumbWidth = typeof thumb.view.width === 'number' ? thumb.view.width : 0;
    return (
        <View {...p} style={input.view}>
            <View style={[track.view, untouchable]}>
                <View style={[fill.view, { width: thumbAt }]}/>
            </View>
            {!isBlank && <View style={[thumb.view, untouchable, { left: thumbAt - thumbWidth / 2 }]}/>}
        </View>
    );
}

const untouchable = { pointerEvents: 'none' } as const;

/** A stepper split diagonally into an increase and a decrease button (see `StepperDrawing`). As a
 *  `control`, it takes focus and steps with ArrowUp and ArrowDown, and screen readers can
 *  step the value with the actions `increment` and `decrement`. */
export const StepperButtons = reactive(function StepperButtons(p: StepperButtonsProps) {
    const root = useWidgetStyle('StepperButtons', p, p.disabled ? ['disabled'] : undefined);
    const c = p.control, isFocusable = !!c && !p.disabled;
    const accessibility: ViewProps = c ? {
        accessible: true, role: 'spinbutton', 'aria-label': c.label, 'aria-disabled': p.disabled,
        accessibilityValue: { min: c.min, max: c.max, now: c.value, text: c.valueText },
        ...!p.disabled && getStepActions(steps => p.stepBy(steps)),
    } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
    const view = useRef<HostInstance>(null);
    useLayoutEffect(() => {
        if (c?.autoFocus)
            view.current?.focus();
    }, []);
    const events = useWidgetEvents(p);
    return (
        <View ref={view} style={root.view} nativeID={c?.id ?? p.id} {...accessibility} focusable={isFocusable}
              tabIndex={isFocusable ? 0 : -1} {...mergeProps(undefined, events, {
                  onKeyDown: (e: KeyDownEvent) => {
                      const steps = isFocusable ? getStepsForKey(e.nativeEvent.key) : 0;
                      if (steps) {
                          p.stepBy(steps);
                          e.preventDefault();
                      }
                  },
              })}>
            {root.provideToView(<StepperDrawing stepBy={p.stepBy} onRelease={p.onRelease} disabled={p.disabled}/>)}
        </View>
    );
});
