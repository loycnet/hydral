import {
    getChoice, m, reactive, useEditorAction, useField, type ChoiceEditorProps, type FieldState, type RadioGroupProps,
    type SegmentedControlProps, type SelectProps,
} from '@holders/core/react';
import { useRef, type KeyboardEvent } from 'react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { partClass } from './styling.js';

/** Radio buttons, one per option, each in a `<label>` with the class `h-option`. */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getChoice(p);
    return (
        <m.Field {...getFieldFrameProps('RadioGroup', p, field)}>
            <div role="radiogroup" {...getGroupAttributes(p, field)} className={partClass('options')}>
                {p.options.map((option, i) =>
                    <label key={choice.keys[i]} className={partClass('option')}
                           data-state={i === choice.selectedIndex ? 'checked' : undefined}>
                        <input type="radio" name={field.controlId} className={partClass('input')}
                               checked={i === choice.selectedIndex} disabled={!field.editable}
                               autoFocus={p.autoFocus && i === Math.max(0, choice.selectedIndex)}
                               onChange={() => editing.change(() => choice.choose(i))}/>
                        <span className={partClass('text')}>{choice.getLabel(option)}</span>
                    </label>)}
            </div>
        </m.Field>
    );
});

/** A row of joined push buttons of which one is pressed, like radio buttons. Arrow keys move
 *  the choice. Each button has the class `h-option`. */
export const SegmentedControl = reactive(function SegmentedControl<T>(p: SegmentedControlProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getChoice(p);
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);
    // Only the chosen button (or the first) is in the tab order; arrow keys move between them
    const focusable = Math.max(0, choice.selectedIndex);
    return (
        <m.Field {...getFieldFrameProps('SegmentedControl', p, field)}>
            <div role="radiogroup" {...getGroupAttributes(p, field)} className={partClass('options')}
                 onKeyDown={onKeyDown}>
                {p.options.map((option, i) =>
                    <button key={choice.keys[i]} type="button" role="radio" ref={b => { buttons.current[i] = b; }}
                            className={partClass('option')} aria-checked={i === choice.selectedIndex}
                            data-state={i === choice.selectedIndex ? 'checked' : undefined}
                            tabIndex={i === focusable ? 0 : -1} disabled={!field.editable}
                            autoFocus={p.autoFocus && i === focusable}
                            onClick={() => editing.change(() => choice.choose(i))}>
                        {choice.getLabel(option)}
                    </button>)}
            </div>
        </m.Field>
    );

    function onKeyDown(e: KeyboardEvent) {
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (delta && field.editable && p.options.length) {
            e.preventDefault();
            const next = (Math.max(0, choice.selectedIndex) + delta + p.options.length) % p.options.length;
            editing.change(() => choice.choose(next));
            buttons.current[next]?.focus();
        }
    }
});

/** A drop-down list (a native `<select>`). If the value is not among the options, it is shown
 *  as an extra option, so that the stored value is never hidden. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getChoice(p);
    const value = p.value.get();
    const isUnlisted = choice.selectedIndex < 0;
    return (
        <m.Field {...getFieldFrameProps('Select', p, field)}>
            <select {...p.htmlSelect} {...getControlAttributes(p, field)} className={partClass('input')}
                    value={isUnlisted ? '' : choice.keys[choice.selectedIndex]}
                    disabled={!field.editable} autoFocus={p.autoFocus}
                    onChange={e => editing.change(() => choice.choose(choice.keys.indexOf(e.target.value)))}>
                {isUnlisted && <option value="" disabled>{value == null ? '' : String(value)}</option>}
                {p.options.map((option, i) =>
                    <option key={choice.keys[i]} value={choice.keys[i]}>
                        {getOptionText(choice.getLabel(option), option)}
                    </option>)}
            </select>
        </m.Field>
    );
});

/** Attributes that name a group of options after the field's label. */
function getGroupAttributes<T>(p: ChoiceEditorProps<T>, field: FieldState) {
    const attributes = getControlAttributes(p, field);
    const isLabelShown = p.label !== undefined && !attributes['aria-label'];
    return { ...attributes, 'aria-labelledby': isLabelShown ? attributes.id + '-label' : undefined };
}

/** A native `<option>` can only contain text. */
function getOptionText(label: unknown, option: unknown): string {
    return typeof label === 'string' || typeof label === 'number' ? String(label) : String(option);
}
