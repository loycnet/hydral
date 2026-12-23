import {
    getChoice, getFieldFrameProps, getMultiChoice, getOptionKey, m, reactive, useEditorAction, useField,
    type CheckBoxGroupProps, type ChoiceEditorProps, type FieldState, type RadioGroupProps,
    type SegmentedControlProps, type ToggleButtonsProps, type UntypedEditorProps, type UntypedHolder,
} from '@loyc/hydral/react';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { getStates, usePressed } from './Button.js';
import { Box } from './CheckBox.js';
import { getPositionStates, PartText, usePart } from './styling.js';
import { claimTap } from './events.js';

// Editors that show all their options at once. Each option is a Pressable (part `option`, in the
// part `options`) with the states `checked` and `pressed` and, since React Native cannot track
// them, `first-child` and `last-child`.

/** Radio buttons, one per option: each option holds a circle (part `radio`, which holds the part
 *  `dot` while checked) and its label (part `text`). */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    const choice = getChoice(p);
    return renderChoices('RadioGroup', p, 'radio', i => i === choice.selectedIndex, choice.choose, choice.getLabel,
                         checked => <RadioMark checked={checked}/>);
});

/** A row of joined buttons of which one is pressed, like radio buttons. */
export const SegmentedControl = reactive(function SegmentedControl<T>(p: SegmentedControlProps<T>) {
    const choice = getChoice(p);
    return renderChoices('SegmentedControl', p, 'radio', i => i === choice.selectedIndex, choice.choose,
                         choice.getLabel);
});

/** Check boxes, one per option: each option holds a box (part `box`, as in a CheckBox) and its
 *  label (part `text`). It looks like a RadioGroup. */
export const CheckBoxGroup = reactive(function CheckBoxGroup<T>(p: CheckBoxGroupProps<T>) {
    const choice = getMultiChoice(p);
    return renderChoices('CheckBoxGroup', p, 'checkbox', choice.isChosen, choice.toggle, choice.getLabel,
                         checked => <Box checked={checked}/>);
});

/** A row of joined buttons, of which any number can be pressed. It looks like a
 *  SegmentedControl. Screen readers call a pressed button "selected". */
export const ToggleButtons = reactive(function ToggleButtons<T>(p: ToggleButtonsProps<T>) {
    const choice = getMultiChoice(p);
    return renderChoices('ToggleButtons', p, 'button', choice.isChosen, choice.toggle, choice.getLabel);
});

type OptionRole = 'radio' | 'checkbox' | 'button';

// Called unconditionally by the choice editors, so it may use hooks. Without `renderMark`, the
// options are buttons that show only their labels.
function renderChoices<T>(type: string,
                          p: UntypedEditorProps & { value: UntypedHolder }
                              & Pick<ChoiceEditorProps<T>, 'options' | 'optionKey'>,
                          role: OptionRole, isChosen: (index: number) => boolean, choose: (index: number) => void,
                          getLabel: (option: T) => ReactNode, renderMark?: (checked: boolean) => ReactNode) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    return (
        <m.Field {...getFieldFrameProps(type, p, field)}>
            <Options role={role === 'radio' ? 'radiogroup' : 'group'} field={field}>
                {p.options.map((option, i) =>
                    <Option key={getOptionKey(p, i)} role={role} checked={isChosen(i)} disabled={!field.editable}
                            states={getPositionStates(i, p.options.length)}
                            onPress={() => editing.change(() => choose(i))}>
                        {renderMark ? <>{renderMark(isChosen(i))}<PartText part="text">{getLabel(option)}</PartText></>
                            : getLabel(option)}
                    </Option>)}
            </Options>
        </m.Field>
    );
}

function Options(p: { role: 'radiogroup' | 'group'; field: FieldState; children: ReactNode }) {
    const options = usePart('options');
    return (
        <View role={p.role} nativeID={p.field.controlId} aria-label={p.field.labelText} style={options.view}>
            {options.provideToView(p.children)}
        </View>
    );
}

interface OptionProps {
    role: OptionRole;
    checked: boolean;
    disabled: boolean;
    states: readonly string[];
    onPress(): void;
    children: ReactNode;
}

// A pressed button is "selected", since React Native has no `aria-pressed`
function Option(p: OptionProps) {
    const [pressed, pressEvents] = usePressed();
    const option = usePart('option', [...getStates({ checked: p.checked, pressed }), ...p.states]);
    const isButton = p.role === 'button';
    return (
        <Pressable {...pressEvents} role={p.role} aria-checked={isButton ? undefined : p.checked}
                   aria-selected={isButton ? p.checked : undefined} aria-disabled={p.disabled}
                   disabled={p.disabled} style={option.view} onPress={claimTap(p.onPress)}>
            {option.provideToView(p.children)}
        </Pressable>
    );
}

function RadioMark(p: { checked: boolean }) {
    const radio = usePart('radio');
    return <View style={radio.view}>{p.checked && <View style={radio.part('dot').view}/>}</View>;
}
