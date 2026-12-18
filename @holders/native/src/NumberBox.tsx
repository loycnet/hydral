import { t, Unit, type Holder } from '@holders/core';
import {
    getFieldFrameProps, getSliderValue, getStepAt, m, reactive, splitStepperShapes, useDragging, useField,
    useNumberEditing, useRepeatWhileHeld, type NumberBoxProps, type SliderProps,
} from '@holders/core/react';
import { useId, useRef, useState } from 'react';
import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';
import { ClipPath, Defs, G, Path, Polygon, Polyline, Svg } from 'react-native-svg';

import { getStates } from './Button.js';
import { useLayoutSizes } from './measuring.js';
import { PartText, usePart } from './styling.js';
import { renderTextField } from './TextBox.js';
import { getStepActions, useDragResponder } from './touch.js';

/** A text box for numbers. When `step` or `displayRange.step` is given, a split stepper (see
 *  `Stepper`) steps the value: a part named `stepper` holding two buttons, `up` and `down`, which
 *  draw their triangles with the parts `face`, `highlight`, `shadow` and `glyph`, whose `color`
 *  paints them. The unit, if any, follows the TextInput in a part named `unit`. */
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

/** The split stepper (see `splitStepperShapes`). React Native cannot clip a touch target to a
 *  triangle, so both buttons cover the stepper, and the one touched steps by the triangle under the
 *  finger, repeating faster and faster while held; that triangle has the state `pressed`. A press
 *  without a touch (a screen reader's, or a test's) steps by the button's own triangle. */
function Stepper(p: { stepBy(steps: number): void; disabled: boolean }) {
    const stepper = usePart('stepper');
    const [sizes, onLayoutOf] = useLayoutSizes();
    const [pressedStep, setPressedStep] = useState<1 | -1>();
    const held = useRef<{ step: 1 | -1; isTouch: boolean }>({ step: 1, isTouch: false });
    const repeater = useRepeatWhileHeld(count => p.stepBy(count * held.current.step));
    return <View style={stepper.view} onLayout={onLayoutOf(0)}>{stepper.provideToView(<>
        {renderStepButton('up', 1)}
        {renderStepButton('down', -1)}
    </>)}</View>;

    function renderStepButton(part: 'up' | 'down', step: 1 | -1) {
        return (
            <StepButton part={part} pressed={pressedStep === step} disabled={p.disabled}
                        onPressIn={e => {
                            const size = sizes[0], { locationX, locationY } = e.nativeEvent;
                            held.current = {
                                step: size ? getStepAt(locationX, locationY, size.width, size.height) : step,
                                isTouch: true,
                            };
                            setPressedStep(held.current.step);
                            repeater.start();
                        }}
                        onPressOut={() => {
                            repeater.stop();
                            setPressedStep(undefined);
                            // onPress follows at once, and must not step again
                            setTimeout(() => { held.current.isTouch = false; });
                        }}
                        onPress={() => {
                            if (!held.current.isTouch)
                                p.stepBy(step);
                        }}/>
        );
    }
}

const StepButton = reactive(function StepButton({ part, pressed, disabled, ...events }: Pick<PressableProps,
    'onPressIn' | 'onPressOut' | 'onPress'> & { part: 'up' | 'down'; pressed: boolean; disabled: boolean }) {
    const button = usePart(part, getStates({ pressed, disabled }));
    const shapes = splitStepperShapes[part], clipId = useId();
    const getColor = (name: string) => button.part(name).font.color;
    const stroke = (name: string, strokeWidth: number) =>
        ({ stroke: getColor(name), strokeWidth, fill: 'none', vectorEffect: 'non-scaling-stroke' } as const);
    return (
        <Pressable {...events} role="button" aria-label={part === 'up' ? t('Increase') : t('Decrease')}
                   disabled={disabled} aria-disabled={disabled} style={button.view}>
            <Svg width="100%" height="100%" viewBox={splitStepperShapes.viewBox} preserveAspectRatio="none"
                 pointerEvents="none">
                <Defs><ClipPath id={clipId}><Polygon points={shapes.points}/></ClipPath></Defs>
                <Polygon points={shapes.points} fill={getColor('face')}/>
                <G clipPath={`url(#${clipId})`}>
                    <Polyline points={shapes.highlightEdges} {...stroke('highlight', 2)}/>
                    <Polyline points={shapes.shadowEdges} {...stroke('shadow', 2)}/>
                </G>
                <Path d={shapes.glyph} {...stroke('glyph', 1.5)}/>
            </Svg>
        </Pressable>
    );
});
