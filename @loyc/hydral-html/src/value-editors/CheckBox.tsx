import { type BooleanEditorProps, type CheckBoxProps, m, reactive, type SwitchProps } from '@loyc/hydral/react';
import { type FieldLogic, useEditorAction, useField } from '@loyc/hydral/impl';
import type { ReactNode } from 'react';

import { checkCss, switchCss } from '../css/defaultCss.js';
import { getFieldFrameProps } from '../panels/FieldEditorFrame.js';
import { installCss, partClass } from '../css/styling.js';
import { getControlAttributes } from '../hooks/editorAttributes.js';

/** A check box. Its label goes in the label column like other editors' labels, or after the box,
 *  inside a `<label>` with the class `h-check`, if `labelAfter`. */
export const CheckBox = reactive(function CheckBox(p: CheckBoxProps) {
    installCss(checkCss);
    const { editing, field, checked } = useBoolEditor(p);
    return renderBoolField('CheckBox', p, field, checked,
        <input type="checkbox" {...p.htmlInput} {...getControlAttributes(p, field)}
               className={partClass('input')} checked={checked} disabled={!field.editable}
               autoFocus={p.autoFocus} onChange={e => editing.set(e.target.checked)}/>);
});

/** An on/off switch: a `<button role="switch">` with the class `h-input`, containing a part
 *  named `thumb`. Its label goes where a CheckBox's goes. */
export const Switch = reactive(function Switch(p: SwitchProps) {
    installCss(checkCss, switchCss);
    const { editing, field, checked } = useBoolEditor(p);
    return renderBoolField('Switch', p, field, checked,
        <button type="button" role="switch" {...p.htmlButton} {...getControlAttributes(p, field)}
                className={partClass('input')} aria-checked={checked} autoFocus={p.autoFocus}
                disabled={!field.editable} onClick={() => editing.set(!checked)}>
            <span className={partClass('thumb')}/>
        </button>);
});

function useBoolEditor(p: BooleanEditorProps) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    return { editing, field, checked: !!p.value.get() };
}

function renderBoolField(type: string, p: BooleanEditorProps, field: FieldLogic, checked: boolean, control: ReactNode) {
    const isLabelAfter = p.labelAfter && p.label !== undefined && field.labelPlacement !== 'none';
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)} label={isLabelAfter ? undefined : p.label}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            {isLabelAfter
                ? <label className={partClass('check')}>
                    {control}<span className={partClass('text')}>{p.label}</span>
                </label>
                : control}
        </m.FieldEditorFrame>
    );
}
