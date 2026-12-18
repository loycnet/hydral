import { t, Unit, type Holder } from '@holders/core';
import {
    getFieldFrameProps, getSliderValue, m, reactive, useDragging, useField, useNumberEditing, type NumberBoxProps,
    type SliderProps,
} from '@holders/core/react';
import { Pressable, Text, View, type ViewProps } from 'react-native';

import { getStates, usePressed } from './Button.js';
import { useLayoutSizes } from './measuring.js';
import { PartText, usePart } from './styling.js';
import { renderTextField } from './TextBox.js';
import { getStepActions, useDragResponder } from './touch.js';

/** A text box for numbers. When `step` or `displayRange.step` is given, buttons (in a part named
 *  `stepper`, with parts `down` and `up`) step the value down and up; on touch screens, they are
 *  easier to hit side by side than stacked. The unit, if any, follows the TextInput in a part
 *  named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    // iOS's decimal pad has no minus sign
    const minShown = p.displayRange?.min ?? (editing.min === undefined ? undefined
        : p.unit instanceof Unit ? p.unit.toDisplay(editing.min, true) : editing.min);
    const keyboardType = minShown !== undefined && minShown >= 0 ? 'decimal-pad' : 'numbers-and-punctuation';
    return renderTextField('NumberBox', p, editing, field, { keyboardType, ...p.nativeTextInput }, { after: <>
        {editing.unitText && <PartText part="unit">{editing.unitText}</PartText>}
        {editing.hasStep && <Stepper stepBy={editing.stepBy} disabled={!field.editable}/>}
    </> });
});

/** A slider for numbers between `min` (0 by default) and `max` (100 by default): a track (part
 *  `track`, holding the part `fill` up to the value) and a thumb (part `thumb`, with the state
 *  `dragging` during a drag), in a part `input` that is tall enough for a finger. A touch on the
 *  input moves the thumb there, and dragging moves it on, in whole `step`s from `min`; if a native
 *  parent such as a ScrollView takes the touch over, the value is restored. The input is an
 *  adjustable control whose screen-reader actions `increment` and `decrement` step the value.
 *  The value follows as text in a part named `value`. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const min = editing.min ?? 0, max = editing.max ?? 100;
    const value = p.value.get() ?? min;
    const fraction = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
    const [sizes, onLayoutOf] = useLayoutSizes();
    const width = sizes[0]?.width ?? 0;
    // The thumb's distance in pixels from the start of the input, which dragging changes
    const thumbAt: Holder<number> = {
        get: () => fraction * width,
        set: x => editing.store(editing.check(getSliderValue(width ? x / width : 0, min, max, editing.step))),
    };
    const dragging = useDragging({ xValue: thumbAt });
    // A drag starts as if the touch were on the thumb, then moves the thumb to the touch
    const responder = useDragResponder(dragging, field.editable, e => {
        const { pageX, pageY, locationX } = e.nativeEvent;
        const originalValue = p.value.get();
        dragging.start(pageX - locationX + thumbAt.get(), pageY, () => editing.store(originalValue));
        dragging.move(pageX, pageY);
    });
    const valueText = editing.text + (editing.unitText ? ' ' + editing.unitText : '');
    return (
        <m.Field {...getFieldFrameProps('Slider', p, field)}>
            <SliderInput {...responder} {...field.editable && getStepActions(steps => editing.stepBy(steps))}
                         nativeID={field.controlId} role="slider" aria-label={field.labelText}
                         aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={valueText}
                         aria-disabled={!field.editable} onLayout={onLayoutOf(0)}
                         thumbAt={thumbAt.get()} thumbStates={dragging.isDragging ? ['dragging'] : []}/>
            <PartText part="value">{valueText}</PartText>
        </m.Field>
    );
});

// The track and the thumb ignore touches, so that the input gets them, with locations relative to
// the input
function SliderInput({ thumbAt, thumbStates, ...p }: ViewProps & { thumbAt: number; thumbStates: string[] }) {
    const input = usePart('input'), track = input.part('track'), fill = track.part('fill');
    const thumb = input.part('thumb', thumbStates);
    const thumbWidth = typeof thumb.view.width === 'number' ? thumb.view.width : 0;
    return (
        <View {...p} style={input.view}>
            <View style={[track.view, untouchable]}>
                <View style={[fill.view, { width: thumbAt }]}/>
            </View>
            <View style={[thumb.view, untouchable, { left: thumbAt - thumbWidth / 2 }]}/>
        </View>
    );
}

const untouchable = { pointerEvents: 'none' } as const;

function Stepper(p: { stepBy(steps: number): void; disabled: boolean }) {
    const stepper = usePart('stepper');
    return <View style={stepper.view}>{stepper.provideToView(<>
        <StepButton part="down" steps={-1} {...p}/>
        <StepButton part="up" steps={1} {...p}/>
    </>)}</View>;
}

const StepButton = reactive(function StepButton(p: {
    part: string; steps: number; stepBy(steps: number): void; disabled: boolean;
}) {
    const [pressed, pressEvents] = usePressed();
    const button = usePart(p.part, getStates({ pressed, disabled: p.disabled }));
    return (
        <Pressable {...pressEvents} role="button" aria-label={p.steps > 0 ? t('Increase') : t('Decrease')}
                   disabled={p.disabled} aria-disabled={p.disabled} style={button.view}
                   onPress={() => p.stepBy(p.steps)}>
            <Text style={button.font}>{p.steps > 0 ? '+' : '−'}</Text>
        </Pressable>
    );
});
