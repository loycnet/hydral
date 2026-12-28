import { type CheckBoxProps, m, reactive, type SwitchProps } from '@loyc/hydral/react';
import { type FieldLogic, getFieldFrameProps, useBoolEditor } from '@loyc/hydral/impl';
import type { ReactNode } from 'react';
import { type PressableProps } from 'react-native';

import { Pressable, Text, View } from '../basics/animatable.js';
import { PartText, usePart } from '../css/styling.js';
import { claimTap } from '../hooks/events.js';

/** A check box: a Pressable (part `check`) holding the part `box`, which shows a check mark (part
 *  `mark`) while checked. Its label goes in the label column like other editors' labels, or after
 *  the box, inside the Pressable, if `labelAfter`. */
export const CheckBox = reactive(function CheckBox(p: CheckBoxProps) {
    const { editing, field, checked } = useBoolEditor(p);
    const toggle = () => editing.set(!checked);
    return renderBoolField('CheckBox', p, field, checked, 'checkbox', toggle, <Box checked={checked}/>);
});

/** An on/off switch: the part `track`, holding the part `thumb` after the part `space`, which fills
 *  the track while on. It is drawn like the HTML head's switch rather than by the platform. Its label goes where a CheckBox's goes. */
export const Switch = reactive(function Switch(p: SwitchProps) {
    const { editing, field, checked } = useBoolEditor(p);
    const toggle = () => editing.set(!checked);
    return renderBoolField('Switch', p, field, checked, 'switch', toggle, <Track/>);
});

// The whole Pressable toggles the value, including the label when it is after the box
function renderBoolField(type: string, p: CheckBoxProps | SwitchProps, field: FieldLogic, checked: boolean,
                         role: 'checkbox' | 'switch', toggle: () => void, control: ReactNode) {
    const isLabelAfter = p.labelAfter && p.label !== undefined && field.labelPlacement !== 'none';
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)} label={isLabelAfter ? undefined : p.label}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            <CheckPart {...p.nativePressable} nativeID={field.controlId} role={role} aria-checked={checked}
                       aria-label={field.labelText} aria-disabled={!field.editable} disabled={!field.editable}
                       onPress={claimTap(toggle)}>
                {control}
                {isLabelAfter && <PartText part="text">{p.label}</PartText>}
            </CheckPart>
        </m.FieldEditorFrame>
    );
}

function CheckPart(p: Omit<PressableProps, 'children'> & { children: ReactNode }) {
    const check = usePart('check');
    const { style } = p;
    return <Pressable {...p} style={typeof style === 'function' ? state => [check.view, style(state)]
                                                                 : [check.view, style]}>
        {check.provideToView(p.children)}
    </Pressable>;
}

/** The part `box` of a check box, which shows a check mark (part `mark`) while checked. */
export function Box(p: { checked: boolean }) {
    const box = usePart('box');
    return <View style={box.view}>{p.checked && <Text style={box.part('mark').text} aria-hidden>✓</Text>}</View>;
}

function Track() {
    const track = usePart('track');
    return (
        <View style={track.view}>
            <View style={track.part('space').view}/>
            <View style={track.part('thumb').view}/>
        </View>
    );
}
