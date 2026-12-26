import { m, type RadioGroupProps, reactive, type SegmentedControlProps, type SelectProps } from '@loyc/hydral/react';
import {
    areOptionsEqual, type FieldLogic, getChoice, getSelectRowKey, getSelectRows, isSearchable, type UntypedEditorProps,
    useEditorAction, useField,
} from '@loyc/hydral/impl';
import { useRef, type KeyboardEvent } from 'react';

import { checkCss, framedEditorCss, segmentedCss, selectCss } from './css.js';
import { DropDownSelect, getSelectRowText } from './DropDownSelect.js';
import { getControlAttributes, getFieldFrameProps } from './FieldEditorFrame.js';
import { installCss, partClass } from './styling.js';

/** Radio buttons, one per option, each in a `<label>` with the class `h-option`. */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    installCss(checkCss);
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getChoice(p);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('RadioGroup', p, field)}>
            <div role="radiogroup" {...getGroupAttributes(p, field)} className={partClass('options')}>
                {choice.rows.map((row, i) =>
                    <label key={row.key} className={partClass('option')}
                           data-state={i === choice.selectedIndex ? 'checked' : undefined}>
                        <input type="radio" name={field.controlId} className={partClass('input')}
                               checked={i === choice.selectedIndex} disabled={!field.editable}
                               autoFocus={p.autoFocus && i === Math.max(0, choice.selectedIndex)}
                               onChange={() => editing.change(row.choose)}/>
                        <span className={partClass('text')}>{row.label}</span>
                    </label>)}
            </div>
        </m.FieldEditorFrame>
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
        <m.FieldEditorFrame {...getFieldFrameProps('SegmentedControl', p, field)}>
            <div role="radiogroup" {...getGroupAttributes(p, field)} className={partClass('options')}
                 onKeyDown={onKeyDown}>
                {choice.rows.map((row, i) =>
                    <button key={row.key} type="button" role="radio" ref={b => { buttons.current[i] = b; }}
                            className={partClass('option')} aria-checked={i === choice.selectedIndex}
                            data-state={i === choice.selectedIndex ? 'checked' : undefined}
                            tabIndex={i === focusable ? 0 : -1} disabled={!field.editable}
                            autoFocus={p.autoFocus && i === focusable}
                            onClick={() => editing.change(row.choose)}>
                        {row.label}
                    </button>)}
            </div>
        </m.FieldEditorFrame>
    );

    function onKeyDown(e: KeyboardEvent) {
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        const count = choice.rows.length;
        if (delta && field.editable && count) {
            e.preventDefault();
            const next = (Math.max(0, choice.selectedIndex) + delta + count) % count;
            editing.change(choice.rows[next].choose);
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
        <m.FieldEditorFrame {...getFieldFrameProps('Select', p, field)}>
            <select {...p.htmlSelect} {...getControlAttributes(p, field)} className={partClass('input')}
                    value={chosen < 0 ? '' : String(chosen)} disabled={!field.editable} autoFocus={p.autoFocus}
                    onChange={e => editing.set(rows[Number(e.target.value)].value)}>
                {chosen < 0 && <option value="" disabled/>}
                {rows.map((row, i) =>
                    <option key={getSelectRowKey(p, row)} value={String(i)} disabled={row.kind === 'unlisted'}>
                        {getSelectRowText(p, row)}
                    </option>)}
            </select>
        </m.FieldEditorFrame>
    );
});

/** Attributes that name a group of options after the field's label. */
export function getGroupAttributes(p: UntypedEditorProps, field: FieldLogic) {
    const attributes = getControlAttributes(p, field);
    const isLabelShown = p.label !== undefined && !attributes['aria-label'];
    return { ...attributes, 'aria-labelledby': isLabelShown ? attributes.id + '-label' : undefined };
}
