import {
    getFieldFrameProps, m, reactive, useEditorAction, useField, type BoolEditorProps, type CheckBoxProps,
    type FieldState, type SwitchProps,
} from '@holders/core/react';
import type { ReactNode } from 'react';
import { Pressable, Switch as NativeSwitch, Text, View, type PressableProps } from 'react-native';

import { PartText, usePart } from './styling.js';
import { claimTap } from './events.js';

/** A check box: a Pressable (part `check`) holding the part `box`, which shows a check mark (part
 *  `mark`) while checked. Its label goes in the label column like other editors' labels, or after
 *  the box, inside the Pressable, if `labelAfter`. */
export const CheckBox = reactive(function CheckBox(p: CheckBoxProps) {
    const { editing, field, checked } = useBoolEditor(p);
    const toggle = () => editing.change(() => p.value.set?.(!checked));
    return renderBoolField('CheckBox', p, field, checked, 'checkbox', toggle, <Box checked={checked}/>);
});

/** An on/off switch: React Native's Switch, whose track takes the color of the part `track`
 *  while on, and whose thumb takes the color of `thumb` (in `track`; otherwise Android paints it
 *  in the app theme's accent color). Its label goes where a CheckBox's goes. */
export const Switch = reactive(function Switch(p: SwitchProps) {
    const { editing, field, checked } = useBoolEditor(p);
    const toggle = () => editing.change(() => p.value.set?.(!checked));
    return renderBoolField('Switch', p, field, checked, 'switch', toggle, <Track checked={checked}/>);
});

function useBoolEditor(p: BoolEditorProps) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    return { editing, field, checked: !!p.value.get() };
}

// The whole Pressable toggles the value, including the label when it is after the box
function renderBoolField(type: string, p: CheckBoxProps | SwitchProps, field: FieldState, checked: boolean,
                         role: 'checkbox' | 'switch', toggle: () => void, control: ReactNode) {
    const isLabelAfter = p.labelAfter && p.label !== undefined && field.labelPlacement !== 'none';
    return (
        <m.Field {...getFieldFrameProps(type, p, field)} label={isLabelAfter ? undefined : p.label}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            <CheckPart {...p.nativePressable} nativeID={field.controlId} role={role} aria-checked={checked}
                       aria-label={field.labelText} aria-disabled={!field.editable} disabled={!field.editable}
                       onPress={claimTap(toggle)}>
                {control}
                {isLabelAfter && <PartText part="text">{p.label}</PartText>}
            </CheckPart>
        </m.Field>
    );
}

function CheckPart(p: Omit<PressableProps, 'children'> & { children: ReactNode }) {
    const check = usePart('check');
    return <Pressable {...p} style={state => [check.view, typeof p.style === 'function' ? p.style(state) : p.style]}>
        {check.provideToView(p.children)}
    </Pressable>;
}

/** The part `box` of a check box, which shows a check mark (part `mark`) while checked. */
export function Box(p: { checked: boolean }) {
    const box = usePart('box');
    return <View style={box.view}>{p.checked && <Text style={box.part('mark').text} aria-hidden>✓</Text>}</View>;
}

// The Pressable around it handles touches, so that the label after it toggles it too
function Track(p: { checked: boolean }) {
    const track = usePart('track');
    return <NativeSwitch value={p.checked} style={{ pointerEvents: 'none' }} importantForAccessibility="no"
                         trackColor={{ false: undefined, true: track.view.backgroundColor as string }}
                         thumbColor={track.part('thumb').view.backgroundColor as string | undefined}/>;
}
