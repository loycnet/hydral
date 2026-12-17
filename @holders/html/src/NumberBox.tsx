import { m, reactive, useField, useNumberEditing, type NumberBoxProps, type SliderProps } from '@holders/core/react';
import { useEffect, useRef, type Ref, type RefObject } from 'react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { partClass } from './styling.js';
import { getTextEvents } from './TextBox.js';

/** A text box for numbers. Arrow keys and the mouse wheel (while focused) step the value. The unit,
 *  if any, follows the `<input>` in a part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const inputRef = useRef<HTMLInputElement>(null);
    useWheelStepping(inputRef, editing.stepBy, field.editable);
    return (
        <m.Field {...getFieldFrameProps('NumberBox', p, field)}>
            <input type="text" inputMode="decimal" {...p.htmlInput} ref={mergeRefs(inputRef, p.htmlInput?.ref)}
                   {...getControlAttributes(p, field)} {...getTextEvents(editing, p.htmlInput)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {editing.unitText && <span className={partClass('unit')}>{editing.unitText}</span>}
        </m.Field>
    );
});

/** A slider for numbers between `min` (0 by default) and `max` (100 by default), followed by the
 *  value as text in a part named `value`. */
export const Slider = reactive(function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    const value = p.value.get();
    return (
        <m.Field {...getFieldFrameProps('Slider', p, field)}>
            <input type="range" {...p.htmlInput} {...getControlAttributes(p, field)} className={partClass('input')}
                   min={p.min ?? 0} max={p.max ?? 100} step={editing.step} value={value ?? p.min ?? 0}
                   disabled={!field.editable} autoFocus={p.autoFocus}
                   onChange={e => editing.store(editing.check(Number(e.target.value)))}/>
            <span className={partClass('value')}>{editing.text}{editing.unitText && ' ' + editing.unitText}</span>
        </m.Field>
    );
});

/** Steps a value when the mouse wheel turns over an element that has focus. React's own wheel
 *  listeners are passive, so they cannot stop the page from scrolling; this listener is not. */
function useWheelStepping(ref: RefObject<HTMLElement | null>, stepBy: (steps: number) => void, enabled: boolean) {
    const stepByRef = useRef(stepBy);
    stepByRef.current = stepBy;
    useEffect(() => {
        const element = ref.current;
        if (element && enabled) {
            const onWheel = (e: WheelEvent) => {
                if (document.activeElement === element && e.deltaY !== 0) {
                    e.preventDefault();
                    stepByRef.current(e.deltaY < 0 ? 1 : -1);
                }
            };
            element.addEventListener('wheel', onWheel, { passive: false });
            return () => element.removeEventListener('wheel', onWheel);
        }
    }, [ref, enabled]);
}

/** Combines this widget's ref with the app's `htmlInput.ref`. */
function mergeRefs<E>(own: RefObject<E | null>, app: Ref<E> | undefined): (element: E | null) => void {
    return element => {
        own.current = element;
        if (typeof app === 'function')
            app(element);
        else if (app)
            app.current = element;
    };
}
