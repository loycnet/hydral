import { m, reactive, type TextAreaProps, type TextBoxProps } from '@loyc/hydral/react';
import {
    type FieldLogic, getFieldFrameProps, type PasswordRevealLogic, type TextEditLogic, type UntypedEditorProps,
    useField, usePasswordReveal, useTextEditing,
} from '@loyc/hydral/impl';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { TextInput, type TextInputInstance, type TextInputProps } from 'react-native';

import { getStates } from '../panels/Button.js';
import { PartText, usePart } from '../css/styling.js';

/** A one-line text box for a holder of any type; non-strings need `parse` (and maybe `stringify`).
 *  Its TextInput is the part `input`, with `secureTextEntry` while a password's text is hidden. */
export const TextBox = reactive(function TextBox<T = string>(p: TextBoxProps<T>) {
    const editing = useTextEditing(p);
    const reveal = usePasswordReveal(p);
    return renderTextField('TextBox', { ...p, atEnd: reveal.atEnd }, editing, useField(p, editing.error),
                           { ...getPasswordInputProps(p, reveal), ...p.nativeTextInput }, {
        after: p.unit && <PartText part="unit">{p.unit}</PartText>,
    });
});

/** A multi-line text box. */
export const TextArea = reactive(function TextArea<T = string>(p: TextAreaProps<T>) {
    const editing = useTextEditing(p, { multiline: true });
    return renderTextField('TextArea', p, editing, useField(p, editing.error),
                           { multiline: true, numberOfLines: 3, ...p.nativeTextInput });
});

/** What `renderTextField` puts around the TextInput besides the Field: `after` follows it in the
 *  Field's frame, `below` goes under the control (see `FieldExtras.nativeBelow`), and `inputRef`
 *  gets the TextInput. */
export interface TextFieldExtras {
    after?: ReactNode;
    below?: ReactNode;
    inputRef?: RefObject<TextInputInstance | null>;
}

/** Renders a Field around a TextInput, with the state `focus` while the TextInput has focus, and
 *  `extras` around it. Called unconditionally by widgets, so it may use hooks. */
export function renderTextField(type: string, p: UntypedEditorProps & { placeholder?: string },
                                editing: Pick<TextEditLogic, 'text' | 'onTextChange' | 'onFocus' | 'onBlur' | 'onKey'>,
                                field: FieldLogic, input: TextInputProps | undefined, extras: TextFieldExtras = {}) {
    const [focused, setFocused] = useState(false);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)}
                            states={[...field.states, ...getStates({ focus: focused })]}
                 nativeBelow={extras.below}>
            <TextInputPart {...input} nativeID={field.controlId} aria-label={field.labelText} value={editing.text}
                           placeholder={p.placeholder} editable={field.editable} focusOnMount={p.autoFocus}
                           inputRef={extras.inputRef}
                           onChangeText={text => editing.onTextChange(text)}
                           onFocus={e => {
                               setFocused(true);
                               editing.onFocus();
                               input?.onFocus?.(e);
                           }}
                           onBlur={e => {
                               setFocused(false);
                               editing.onBlur();
                               input?.onBlur?.(e);
                           }}
                           onKeyPress={e => {
                               editing.onKey(e.nativeEvent.key);
                               input?.onKeyPress?.(e);
                           }}/>
            {extras.after}
        </m.FieldEditorFrame>
    );
}

/** A TextInput styled as the part `input` of the Field's frame around it. Its placeholder has the
 *  color of the input's part `placeholder`. With `focusOnMount`, it takes the focus after the
 *  first frame, since `autoFocus` fails in a Modal on Android. */
function TextInputPart({ focusOnMount, inputRef, ...p }: TextInputProps & {
    focusOnMount?: boolean; inputRef?: RefObject<TextInputInstance | null>;
}) {
    const input = usePart('input');
    const ownRef = useRef<TextInputInstance>(null);
    const ref = inputRef ?? ownRef;
    useEffect(() => {
        if (focusOnMount) {
            const timer = setTimeout(() => ref.current?.focus(), 100);
            return () => clearTimeout(timer);
        }
    }, []);
    return <TextInput ref={ref} placeholderTextColor={input.part('placeholder').font.color as string} {...p}
                      style={[input.text, p.style]}/>;
}

/** Gets the props of a password box's TextInput: `secureTextEntry` while `reveal` hides the text,
 *  hints for password managers, and no autocorrection or capitalization of the text while it is
 *  shown. Give `nativeTextInput` an `autoComplete` of `new-password` in a form that chooses one. */
function getPasswordInputProps(p: Pick<TextBoxProps, 'isPassword'>, reveal: PasswordRevealLogic): TextInputProps {
    return p.isPassword ? {
        secureTextEntry: reveal.isHidden, autoComplete: 'current-password', textContentType: 'password',
        autoCorrect: false, autoCapitalize: 'none',
    } : {};
}
