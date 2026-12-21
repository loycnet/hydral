import { t } from '@loyc/hydra';
import {
    getFieldFrameProps, m, reactive, useField, usePasswordReveal, useTextEditing, type FieldState, type TextAreaProps,
    type TextBoxProps, type TextEditing, type UntypedEditorProps,
} from '@loyc/hydra/react';
import type { ReactNode } from 'react';

import { TextInput, type TextInputProps } from '../host/TextInput.js';
import { PartText, usePart } from './styling.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`).
 *  Its TextInput is the part `input`, which shows a bullet for each character while a password's
 *  text is hidden. A terminal cannot draw the eye of the button that shows the text, so its face is
 *  "Show" or "Hide" (translated). */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    const editing = useTextEditing(p);
    const reveal = usePasswordReveal(p, isHidden => isHidden ? t('Show') : t('Hide'));
    return renderTextField('TextBox', { ...p, atEnd: reveal.atEnd }, editing, useField(p, editing.error),
                           { secureTextEntry: reveal.isHidden, ...p.tuiInput }, {
        after: p.unit && <PartText part="unit">{p.unit}</PartText>,
    });
});

/** A multi-line text box, three rows tall by default; lines wrap at its width while editing. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    const editing = useTextEditing(p, { multiline: true });
    return renderTextField('TextArea', p, editing, useField(p, editing.error), { multiline: true, ...p.tuiInput });
});

/** What `renderTextField` puts after the TextInput in the Field's frame. */
export interface TextFieldExtras {
    after?: ReactNode;
}

/** Renders a Field around a TextInput (the part `input`) that edits with `editing`, and `extras`
 *  after it. Called unconditionally by widgets, so it may use hooks. */
export function renderTextField(type: string, p: UntypedEditorProps & { placeholder?: string },
                                editing: Pick<TextEditing, 'text' | 'onTextChange' | 'onFocus' | 'onBlur' | 'onKey'>,
                                field: FieldState, input: Partial<TextInputProps> | undefined,
                                extras: TextFieldExtras = {}) {
    return (
        <m.Field {...getFieldFrameProps(type, p, field)}>
            <TextInputPart {...input} id={field.controlId} aria-label={field.labelText} value={editing.text}
                           placeholder={p.placeholder} editable={field.editable} disabled={field.disabled}
                           autoFocus={p.autoFocus} aria-invalid={field.states.includes('invalid') || undefined}
                           onChangeText={text => editing.onTextChange(text)}
                           onFocus={e => {
                               editing.onFocus();
                               input?.onFocus?.(e);
                           }}
                           onBlur={e => {
                               editing.onBlur();
                               input?.onBlur?.(e);
                           }}
                           onKeyDown={e => {
                               input?.onKeyDown?.(e);
                               if (!e.defaultPrevented && editing.onKey(e.key))
                                   e.preventDefault();
                           }}/>
            {extras.after}
        </m.Field>
    );
}

/** A TextInput styled as the part `input` of the Field's frame around it, with the parts
 *  `placeholder` and `selection`. */
function TextInputPart(p: TextInputProps) {
    const input = usePart('input');
    return <TextInput placeholderStyle={input.part('placeholder').style} selectionStyle={input.part('selection').style}
                      {...p} style={p.style ? { ...input.style, ...p.style } : input.style}/>;
}
