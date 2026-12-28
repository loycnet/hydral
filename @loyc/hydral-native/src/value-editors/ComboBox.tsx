import { t } from '@loyc/hydral';
import { type ComboBoxProps, e, reactive, useHeldState } from '@loyc/hydral/react';
import { getStates, stringifyValue, useComboBoxList, useField, useTextEditing } from '@loyc/hydral/impl';
import { type PressableProps } from 'react-native';

import { Pressable, Text } from '../basics/animatable.js';
import { usePressed } from '../hooks/usePressed.js';
import { usePart } from '../css/styling.js';
import { claimTap } from '../hooks/events.js';
import { renderTextField } from './TextBox.js';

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
        onKey: (key: string) => list.popup.onKey({ key }) || editing.onKey(key),
    };
    const suggestions = list.isOpen &&
        <e.ListBox<T> list={list.suggestions} value={list.highlight} cursor={list.cursor} focusable={false}
                      label={p.label} labelPlacement="none" getKey={p.getKey} equals={p.equals}
                      getLabel={option => p.getLabel ? p.getLabel(option) : stringifyValue(p, option)}
                      onPick={list.pick}/>;
    return renderTextField('ComboBox', p, typing, field, {
        role: 'combobox', 'aria-expanded': list.isOpen, ...app,
        onSubmitEditing(e) {
            list.popup.onKey({ key: 'Enter' });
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
