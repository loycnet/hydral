import { useEffect, useId, useRef, useState } from 'react';

import { getClearing } from '../logic/clearing.js';
import type { StepperButtonsProps, StepperProps } from '../contracts/contracts.js';
import { getFieldFrameProps, useField, useNumberEditing } from '../logic/editing.js';
import { reactive } from '../all-purpose/reactivity.js';
import { m, s } from '../framework/registry.js';
import { useRepeatWhileHeld } from '../all-purpose/repeating.js';

/** Shows the value of a number holder with `m.StepperButtons` before it (unless `hideValue`):
 *  a compact alternative to a NumberBox or a Slider, with the same props. The buttons are the
 *  control, named by the label; the value is a Span with the class `value`. If `blank` is given,
 *  a × after it, Delete and Backspace clear the value (see `getClearing`). */
export const Stepper = reactive(function Stepper<T extends number | undefined = number>(p: StepperProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const clearing = getClearing(p, editing, field);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Stepper', p, field)}>
            <m.StepperButtons stepBy={editing.stepBy} onRelease={editing.commit} disabled={!field.editable} control={{
                id: field.controlId, label: field.labelText, value: editing.getShownValue(), min: editing.min,
                max: editing.max, valueText: editing.valueText, autoFocus: p.autoFocus,
            }} onKeyDown={clearing.onKeyDown}/>
            {!p.hideValue && <m.Span class="value">{editing.valueText}</m.Span>}
            {clearing.button}
        </m.FieldEditorFrame>
    );
});

/** Draws a stepper for the heads' `m.StepperButtons`: a rectangle that the diagonal from its lower
 *  left corner to its upper right corner splits into an `up` triangle with a + and a `down` one
 *  with a −. Each is a group holding the parts `face`, `highlight` and `shadow` (its edges toward
 *  the upper left and the lower right, drawn 1px wide for a raised look) and `glyph`, whose
 *  `color` paints them. Holding a triangle steps faster and faster (`useRepeatWhileHeld`); the
 *  one held has the state `pressed`, which also moves its glyph down and right a little. The
 *  drawing stretches to its container, which gives it its size. */
export function StepperDrawing(p: Pick<StepperButtonsProps, 'stepBy' | 'onRelease' | 'disabled'>) {
    const [pressedStep, setPressedStep] = useState<number>();
    const held = useRef(1);
    const repeater = useRepeatWhileHeld(count => p.stepBy(count * held.current, true));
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
    // An ID for the clip paths; React's IDs contain characters that `url(#...)` does not allow
    const clipId = useId().replace(/[^\w-]/g, '');
    return (
        <m.Svg viewBox={StepperShapes.viewBox} preserveAspectRatio="none" width="100%" height="100%"
               pointerEvents={p.disabled ? 'none' : undefined} aria-hidden>
            {renderTriangle('up', 1)}
            {renderTriangle('down', -1)}
        </m.Svg>
    );

    function renderTriangle(part: 'up' | 'down', step: number) {
        const shape = StepperShapes[part], clip = `${clipId}-${part}`, isPressed = pressedStep === step;
        return (
            <s.G part={part} partStates={isPressed ? ['pressed'] : p.disabled ? ['disabled'] : undefined}
                 onPointerDown={e => {
                     if (!p.disabled && (e.button === undefined || e.button === 0)) {
                         e.currentTarget.setPointerCapture(e.pointerId);
                         held.current = step;
                         setPressedStep(step);
                         repeater.start();
                     }
                 }}
                 onPointerUp={release} onPointerCancel={release}>
                <s.Defs><s.ClipPath id={clip}><s.Polygon points={shape.points}/></s.ClipPath></s.Defs>
                <s.Polygon part="face" points={shape.points} fill="currentColor"/>
                {/* Twice as wide as shown, since the clip hides the outer half */}
                <s.G clipPath={`url(#${clip})`}>
                    <s.Polyline part="highlight" points={shape.highlightEdges} {...edgeStroke}/>
                    <s.Polyline part="shadow" points={shape.shadowEdges} {...edgeStroke}/>
                </s.G>
                <s.Path part="glyph" d={shape.glyph} stroke="currentColor" strokeWidth={2} fill="none"
                        transform={isPressed ? 'translate(1 1)' : undefined}/>
            </s.G>
        );
    }
}

/** The shapes of `StepperDrawing`, square, in its viewBox. */
export const StepperShapes = {
    viewBox: '0 0 30 30',
    up: {
        points: '0,0 30,0 0,30',
        highlightEdges: '0,30 0,0 30,0', shadowEdges: '30,0 0,30',
        glyph: 'M5,9H13M9,5V13',
    },
    down: {
        points: '30,0 30,30 0,30',
        highlightEdges: '0,30 30,0', shadowEdges: '30,0 30,30 0,30',
        glyph: 'M17,21H25',
    },
} as const;

const edgeStroke = {
    stroke: 'currentColor', strokeWidth: 2, fill: 'none', vectorEffect: 'non-scaling-stroke',
} as const;
