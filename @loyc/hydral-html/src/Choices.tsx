import {
    areOptionsEqual, getChoice, getSelectRowKey, getSelectRows, isSearchable, m, reactive, useEditorAction, useField,
    type FieldState, type RadioGroupProps, type SegmentedControlProps, type SelectProps, type UntypedEditorProps,
} from '@loyc/hydral/react';
import { useRef, type KeyboardEvent } from 'react';

import { checkCss, framedEditorCss, segmentedCss, selectCss } from './css.js';
import { DropDownSelect, getSelectRowText } from './DropDownSelect.js';
import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { installCss, partClass } from './styling.js';

/** Radio buttons, one per option, each in a `<label>` with the class `h-option`. */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    installCss(checkCss);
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
    installCss(segmentedCss);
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

/** A drop-down list. A searchable Select (by default, one with more than 20 options) is a
 *  `DropDownSelect`; otherwise it is a native `<select>`, unless `htmlNative` says otherwise. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    return (p.htmlNative ?? !isSearchable(p)) ? <NativeSelect {...p}/> : <DropDownSelect {...p}/>;
});

/** A native `<select>`. Its options are the rows of `getSelectRows`, so if the value is not among
 *  the options, it is shown as an extra option, and the stored value is never hidden. */
export const NativeSelect = reactive(function NativeSelect<T>(p: SelectProps<T>) {
    installCss(framedEditorCss, selectCss);
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const rows = getSelectRows(p, '');
    const value = p.value.get();
    const chosen = rows.findIndex(row => areOptionsEqual(p, row.value, value));
    return (
        <m.Field {...getFieldFrameProps('Select', p, field)}>
            <select {...p.htmlSelect} {...getControlAttributes(p, field)} className={partClass('input')}
                    value={chosen < 0 ? '' : String(chosen)} disabled={!field.editable} autoFocus={p.autoFocus}
                    onChange={e => editing.set(rows[Number(e.target.value)].value)}>
                {chosen < 0 && <option value="" disabled/>}
                {rows.map((row, i) =>
                    <option key={getSelectRowKey(p, row)} value={String(i)} disabled={row.kind === 'unlisted'}>
                        {getSelectRowText(p, row)}
                    </option>)}
            </select>
        </m.Field>
    );
});

/** Attributes that name a group of options after the field's label. */
export function getGroupAttributes(p: UntypedEditorProps, field: FieldState) {
    const attributes = getControlAttributes(p, field);
    const isLabelShown = p.label !== undefined && !attributes['aria-label'];
    return { ...attributes, 'aria-labelledby': isLabelShown ? attributes.id + '-label' : undefined };
}
