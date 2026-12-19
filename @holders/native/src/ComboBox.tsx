import { t } from '@holders/core';
import {
    e, reactive, stringifyValue, useComboBoxList, useField, useHeldState, useTextEditing, type ComboBoxProps,
} from '@holders/core/react';
import { Pressable, Text, type PressableProps } from 'react-native';

import { getStates, usePressed } from './Button.js';
import { usePart } from './styling.js';
import { claimTap } from './events.js';
import { renderTextField } from './TextBox.js';

/** The rows that PageDown and PageUp, on a hardware keyboard, move through the suggestions. */
const pageSize = 8;

/** A text box whose options are suggestions. Typing stores the text as a TextBox does, and lists
 *  the options that match the text, best first, in an `e.ListBox` under the text box (in the
 *  Field's part `below`); the arrow button (part `arrow`) lists every option. Pressing a
 *  suggestion, or the keyboard's Enter key on the suggestion of the cursor, stores it. Its
 *  TextInput has the role `combobox`. The list is not in a `c.Popup`, because a popup is a Modal,
 *  which takes the focus (and the soft keyboard) away from the TextInput on Android. */
export const ComboBox = reactive(function ComboBox<T = string>(p: ComboBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const open = useHeldState(false);
    const list = useComboBoxList(p, editing, field.editable, { open, show: () => open.set(true) });
    const app = p.nativeTextInput;
    const typing = {
        ...editing,
        onTextChange(text: string) {
            editing.onTextChange(text);
            list.onType(text);
        },
        onKey: (key: string) => list.onKey(key, pageSize) || editing.onKey(key),
    };
    const suggestions = list.isOpen &&
        <e.ListBox<T> options={list.suggestions} value={list.highlight} cursor={list.cursor} focusable={false}
                      label={p.label} labelPlacement="none" optionKey={p.optionKey} equals={p.equals}
                      optionLabel={option => p.optionLabel ? p.optionLabel(option) : stringifyValue(p, option)}
                      onPick={list.pick}/>;
    return renderTextField('ComboBox', p, typing, field, {
        role: 'combobox', 'aria-expanded': list.isOpen, ...app,
        onSubmitEditing(e) {
            list.onKey('Enter', pageSize);
            app?.onSubmitEditing?.(e);
        },
    }, {
        after: <ArrowPart role="button" aria-label={t('Show suggestions')} disabled={!field.editable}
                          onPress={claimTap(() => list.isOpen ? open.set(false) : list.showAll())}/>,
        below: suggestions || undefined,
    });
});

function ArrowPart(p: Omit<PressableProps, 'children' | 'style'>) {
    const [pressed, pressEvents] = usePressed();
    const arrow = usePart('arrow', getStates({ pressed, disabled: p.disabled ?? undefined }));
    return (
        <Pressable {...p} {...pressEvents} style={arrow.view}>
            <Text style={arrow.font}>▾</Text>
        </Pressable>
    );
}
