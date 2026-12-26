import { m, reactive, type TextAreaProps, type TextBoxProps } from '@loyc/hydral/react';
import {
    type PasswordRevealLogic, type TextEditLogic, useField, usePasswordReveal, useTextEditing,
} from '@loyc/hydral/impl';
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react';

import { framedEditorCss, noRevealButtonCss, textAreaCss } from './css.js';
import { getControlAttributes, getFieldFrameProps } from './FieldEditorFrame.js';
import { installCss, partClass } from './styling.js';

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

/** Event handlers of a text control, which call any handlers the app gave in `htmlInput`. */
export function getTextEvents<E extends HTMLInputElement | HTMLTextAreaElement>(
    editing: Pick<TextEditLogic, 'onTextChange' | 'onFocus' | 'onBlur' | 'onKey'>,
    app: {
        onChange?(e: ChangeEvent<E>): void; onFocus?(e: FocusEvent<E>): void; onBlur?(e: FocusEvent<E>): void;
        onKeyDown?(e: KeyboardEvent<E>): void;
    } | undefined) {
    return {
        onChange: (e: ChangeEvent<E>) => {
            app?.onChange?.(e);
            editing.onTextChange(e.target.value);
        },
        onFocus: (e: FocusEvent<E>) => {
            app?.onFocus?.(e);
            editing.onFocus();
        },
        onBlur: (e: FocusEvent<E>) => {
            app?.onBlur?.(e);
            editing.onBlur();
        },
        onKeyDown: (e: KeyboardEvent<E>) => {
            app?.onKeyDown?.(e);
            if (!e.defaultPrevented && editing.onKey(e.key))
                e.preventDefault();
        },
    };
}
