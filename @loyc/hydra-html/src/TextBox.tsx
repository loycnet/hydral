import {
    m, reactive, useField, useTextEditing, type TextAreaProps, type TextBoxProps, type TextEditing,
} from '@loyc/hydra/react';
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react';

import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { partClass } from './styling.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`).
 *  Its `<input>` has the class `h-input`, and its `unit`, if any, follows in a part named `unit`. */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const input = p.htmlInput;
    return (
        <m.Field {...getFieldFrameProps('TextBox', p, field)}>
            <input type="text" {...input} {...getControlAttributes(p, field)} {...getTextEvents(editing, input)}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            {renderUnit(p.unit)}
        </m.Field>
    );
});

/** Renders the text after a box, such as its unit, in a part named `unit`. */
export function renderUnit(text: string | undefined) {
    return text && <span className={partClass('unit')}>{text}</span>;
}

/** A multi-line text box. Its `<textarea>` has the class `h-input`. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    const editing = useTextEditing(p, { multiline: true });
    const field = useField(p, editing.error);
    const textArea = p.htmlTextArea;
    return (
        <m.Field {...getFieldFrameProps('TextArea', p, field)}>
            <textarea rows={3} {...textArea} {...getControlAttributes(p, field)} {...getTextEvents(editing, textArea)}
                      className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                      readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
        </m.Field>
    );
});

/** Event handlers of a text control, which call any handlers the app gave in `htmlInput`. */
export function getTextEvents<E extends HTMLInputElement | HTMLTextAreaElement>(
    editing: Pick<TextEditing, 'onTextChange' | 'onFocus' | 'onBlur' | 'onKey'>,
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
