import { m, reactive, type TextAreaProps, type TextBoxProps } from '@loyc/hydral/react';
import { type PasswordRevealLogic, useField, usePasswordReveal, useTextEditing } from '@loyc/hydral/impl';

import { framedEditorCss, noRevealButtonCss, textAreaCss } from '../css/defaultCss.js';
import { getFieldFrameProps } from '../panels/FieldEditorFrame.js';
import { installCss, partClass } from '../css/styling.js';
import { getControlAttributes, getTextEvents } from '../hooks/editorAttributes.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`).
 *  Its `<input>` has the class `h-input`, and its `unit`, if any, follows in a part named `unit`.
 *  A password box (`isPassword`) has the type `password` while its text is hidden. */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    installCss(framedEditorCss, noRevealButtonCss);
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const reveal = usePasswordReveal(p);
    const input = p.htmlInput;
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('TextBox', p, field)} atEnd={reveal.atEnd}>
            <input {...getTextInputAttributes(p, reveal)} {...input} {...getControlAttributes(p, field)}
                   {...getTextEvents(editing, input)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {renderUnit(p.unit)}
        </m.FieldEditorFrame>
    );
});

/** Gets the attributes of a TextBox's `<input>` that come from its props: `controlAria`, and those
 *  that depend on `isPassword`: the `type`, which is `password` while `reveal` hides the text, and
 *  for a password, `autoComplete="current-password"`, and no spell checking or capitalization of
 *  the text while it is shown. Give `htmlInput` an `autoComplete` of `new-password` in a form that
 *  chooses a password. */
export function getTextInputAttributes(
    p: Pick<TextBoxProps, 'isPassword' | 'controlAria'>, reveal: PasswordRevealLogic,
) {
    return {
        ...p.controlAria,
        ...p.isPassword
            ? { type: reveal.isHidden ? 'password' : 'text', autoComplete: 'current-password', spellCheck: false,
                autoCapitalize: 'off' }
            : { type: 'text' },
    };
}

/** Renders the text after a box, such as its unit, in a part named `unit`. */
export function renderUnit(text: string | undefined) {
    return text && <span className={partClass('unit')}>{text}</span>;
}

/** A multi-line text box. Its `<textarea>` has the class `h-input`. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    installCss(framedEditorCss, textAreaCss);
    const editing = useTextEditing(p, { multiline: true });
    const field = useField(p, editing.error);
    const textArea = p.htmlTextArea;
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('TextArea', p, field)}>
            <textarea rows={3} {...textArea} {...getControlAttributes(p, field)} {...getTextEvents(editing, textArea)}
                      className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                      readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
        </m.FieldEditorFrame>
    );
});
