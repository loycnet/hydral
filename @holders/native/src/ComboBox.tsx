import {
    c, e, getAnchorRect, reactive, stringifyValue, useComboBoxList, useField, useTextEditing, type ComboBoxProps,
} from '@holders/core/react';
import { useRef, type Ref } from 'react';
import { Pressable, Text, type HostInstance, type PressableProps, type TextInputInstance } from 'react-native';

import { getStates, usePressed } from './Button.js';
import { useDropDown } from './dropDown.js';
import { usePart } from './styling.js';
import { renderTextField } from './TextBox.js';

/** The rows that PageDown and PageUp, on a hardware keyboard, move through the suggestions. */
const pageSize = 8;

/** A text box whose options are suggestions. Typing stores the text as a TextBox does, and lists
 *  the options that match the text, best first, in an `e.ListBox` in a `c.Popup` that counts as a
 *  `DropDown`; the arrow button (part `arrow`) lists every option. Pressing a suggestion, or the
 *  keyboard's Enter key on the suggestion of the cursor, stores it. Its TextInput has the role
 *  `combobox`; the list stays open when the TextInput loses the focus, which a Modal takes on
 *  Android. */
export const ComboBox = reactive(function ComboBox<T = string>(p: ComboBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const input = useRef<TextInputInstance>(null), arrow = useRef<HostInstance>(null);
    // The drop-down is at least as wide as the text box and the arrow together
    const dropDown = useDropDown(() => ({ ...getAnchorRect(input), right: getAnchorRect(arrow).right }));
    const list = useComboBoxList(p, editing, field.editable, dropDown);
    const app = p.nativeTextInput;
    const typing = {
        ...editing,
        onTextChange(text: string) {
            editing.onTextChange(text);
            list.onType(text);
        },
        onKey: (key: string) => list.onKey(key, pageSize) || editing.onKey(key),
    };
    const popup = (
        <c.Popup open={{ get: () => list.isOpen, set: open => dropDown.open.set(open) }} anchor={input}
                 style={dropDown.style}>
            <e.ListBox<T> options={list.suggestions} value={list.highlight} cursor={list.cursor} focusable={false}
                          label={p.label} labelPlacement="none" optionKey={p.optionKey}
                          optionLabel={option => p.optionLabel ? p.optionLabel(option) : stringifyValue(p, option)}
                          onPick={list.pick}/>
        </c.Popup>
    );
    return renderTextField('ComboBox', p, typing, field, {
        role: 'combobox', 'aria-expanded': list.isOpen, ...app,
        onSubmitEditing(e) {
            list.onKey('Enter', pageSize);
            app?.onSubmitEditing?.(e);
        },
    }, <>
        <ArrowPart ref={arrow} role="button" aria-label="Show suggestions" disabled={!field.editable}
                   onPress={() => list.isOpen ? dropDown.open.set(false) : list.showAll()}/>
        {popup}
    </>, input);
});

function ArrowPart(p: Omit<PressableProps, 'children' | 'style'> & { ref: Ref<HostInstance> }) {
    const [pressed, pressEvents] = usePressed();
    const arrow = usePart('arrow', getStates({ pressed, disabled: p.disabled ?? undefined }));
    return (
        <Pressable {...p} {...pressEvents} style={arrow.view}>
            <Text style={arrow.font}>▾</Text>
        </Pressable>
    );
}
