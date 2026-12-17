import { m, reactive, useEditorAction, useField, type CheckBoxProps, type SwitchProps } from '@holders/core/react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { partClass } from './styling.js';

/** A check box whose label follows the box, inside a `<label>` with the class `h-check`. In a
 *  form with labels on the left, it lines up with the other editors' controls. */
export const CheckBox = reactive(function CheckBox(p: CheckBoxProps) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const checked = !!p.value.get();
    return (
        <m.Field {...getFieldFrameProps('CheckBox', p, field)}
                 label={field.labelPlacement === 'none' ? p.label : undefined}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            <label className={partClass('check')}>
                <input type="checkbox" {...p.htmlInput} {...getControlAttributes(p, field)}
                       className={partClass('input')} checked={checked} disabled={!field.editable}
                       autoFocus={p.autoFocus} onChange={e => editing.change(() => p.value.set?.(e.target.checked))}/>
                {p.label !== undefined && field.labelPlacement !== 'none'
                    && <span className={partClass('text')}>{p.label}</span>}
            </label>
        </m.Field>
    );
});

/** An on/off switch: a `<button role="switch">` with the class `h-input`, containing a part
 *  named `thumb`, followed by its label. */
export const Switch = reactive(function Switch(p: SwitchProps) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const checked = !!p.value.get();
    return (
        <m.Field {...getFieldFrameProps('Switch', p, field)}
                 label={field.labelPlacement === 'none' ? p.label : undefined}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            <label className={partClass('check')}>
                <button type="button" role="switch" {...p.htmlButton} {...getControlAttributes(p, field)}
                        className={partClass('input')} aria-checked={checked} autoFocus={p.autoFocus}
                        disabled={!field.editable} onClick={() => editing.change(() => p.value.set?.(!checked))}>
                    <span className={partClass('thumb')}/>
                </button>
                {p.label !== undefined && field.labelPlacement !== 'none'
                    && <span className={partClass('text')}>{p.label}</span>}
            </label>
        </m.Field>
    );
});
