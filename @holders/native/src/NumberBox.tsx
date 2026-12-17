import { reactive, useField, useNumberEditing, type NumberBoxProps } from '@holders/core/react';
import { Pressable, Text, View } from 'react-native';

import { getStates, usePressed } from './Button.js';
import { usePart } from './styling.js';
import { renderTextField } from './TextBox.js';

/** A text box for numbers. When `step` is given, buttons (in a part named `stepper`, with parts
 *  `down` and `up`) step the value down and up; on touch screens, they are easier to hit side by
 *  side than stacked. The unit, if any, follows the TextInput in a part named `unit`. */
export const NumberBox = reactive(function NumberBox<T extends number | undefined = number>(p: NumberBoxProps<T>) {
    const editing = useNumberEditing(p);
    const field = useField(p, editing.error);
    // iOS's decimal pad has no minus sign
    const keyboardType = p.min !== undefined && p.min >= 0 ? 'decimal-pad' : 'numbers-and-punctuation';
    return renderTextField('NumberBox', p, editing, field, { keyboardType, ...p.nativeTextInput }, { after: <>
        {editing.unitText && <UnitPart text={editing.unitText}/>}
        {p.step !== undefined && <Stepper stepBy={editing.stepBy} disabled={!field.editable}/>}
    </> });
});

function UnitPart(p: { text: string }) {
    return <Text style={usePart('unit').text}>{p.text}</Text>;
}

function Stepper(p: { stepBy(steps: number): void; disabled: boolean }) {
    const stepper = usePart('stepper');
    return <View style={stepper.view}>{stepper.provideToView(<>
        <StepButton part="down" steps={-1} {...p}/>
        <StepButton part="up" steps={1} {...p}/>
    </>)}</View>;
}

function StepButton(p: { part: string; steps: number; stepBy(steps: number): void; disabled: boolean }) {
    const [pressed, pressEvents] = usePressed();
    const button = usePart(p.part, getStates({ pressed, disabled: p.disabled }));
    return (
        <Pressable {...pressEvents} role="button" aria-label={p.steps > 0 ? 'Increase' : 'Decrease'}
                   disabled={p.disabled} aria-disabled={p.disabled} style={button.view}
                   onPress={() => p.stepBy(p.steps)}>
            <Text style={button.font}>{p.steps > 0 ? '+' : '−'}</Text>
        </Pressable>
    );
}
