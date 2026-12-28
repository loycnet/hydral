import {
    type ArrangedChoiceProps, type CheckBoxGroupProps, m, type MultiChoiceEditorProps, type RadioGroupProps, reactive,
    type SegmentedControlProps, type ToggleButtonsProps,
} from '@loyc/hydral/react';
import {
    type ChoiceRow, type FieldLogic, getChoice, getFieldFrameProps, getMultiChoice, getMultiChoiceRows, getStates,
    type UntypedEditorProps, type UntypedHolder, useEditorAction, useField,
} from '@loyc/hydral/impl';
import type { ReactNode } from 'react';

import { Pressable, View } from '../basics/animatable.js';
import { usePressed } from '../hooks/usePressed.js';
import { Box } from './CheckBox.js';
import { getPositionStates, PartText, usePart } from '../css/styling.js';
import { claimTap } from '../hooks/events.js';

// Editors that show all their options at once. Each option is a Pressable (part `option`, in the
// part `options`) with the states `checked` and `pressed` and, since React Native cannot track
// them, `first-child` and `last-child`. If `render` arranges the options, the part `options` has the
// state `arranged`.

/** Radio buttons, one per option: each option holds a circle (part `radio`, which holds the part
 *  `dot` while checked) and its label (part `text`). */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    return renderChoice('RadioGroup', p, checked => <RadioMark checked={checked}/>);
});

/** A row of joined buttons of which one is pressed, like radio buttons. */
export const SegmentedControl = reactive(function SegmentedControl<T>(p: SegmentedControlProps<T>) {
    return renderChoice('SegmentedControl', p);
});

/** Check boxes, one per option: each option holds a box (part `box`, as in a CheckBox) and its
 *  label (part `text`). It looks like a RadioGroup. */
export const CheckBoxGroup = reactive(function CheckBoxGroup<T>(p: CheckBoxGroupProps<T>) {
    return renderMultiChoice('CheckBoxGroup', p, 'checkbox', checked => <Box checked={checked}/>);
});

/** A row of joined buttons, of which any number can be pressed. It looks like a
 *  SegmentedControl. Screen readers call a pressed button "selected". */
export const ToggleButtons = reactive(function ToggleButtons<T>(p: ToggleButtonsProps<T>) {
    return renderMultiChoice('ToggleButtons', p, 'button');
});

type OptionRole = 'radio' | 'checkbox' | 'button';
type RenderMark = (checked: boolean) => ReactNode;

function renderChoice<T>(type: string, p: RadioGroupProps<T>, renderMark?: RenderMark) {
    const { rows, selectedIndex } = getChoice(p);
    return renderChoices(type, p, 'radio', rows, i => i === selectedIndex, renderMark);
}

function renderMultiChoice<T>(type: string, p: MultiChoiceEditorProps<T> & ArrangedChoiceProps, role: OptionRole,
                              renderMark?: RenderMark) {
    const choice = getMultiChoice(p);
    return renderChoices(type, p, role, getMultiChoiceRows(p, choice), choice.isChosen, renderMark);
}

// Called unconditionally by the choice editors, so it may use hooks. Without `renderMark`, the
// options are buttons that show only their labels.
function renderChoices(type: string, p: UntypedEditorProps & ArrangedChoiceProps & { value: UntypedHolder },
                       role: OptionRole, rows: readonly ChoiceRow[], isChosen: (index: number) => boolean,
                       renderMark?: RenderMark) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const options = rows.map((row, i) =>
        <Option key={row.key} role={role} checked={isChosen(i)} disabled={!field.editable}
                states={getPositionStates(i, rows.length)} onPress={() => editing.change(row.choose)}>
            {renderMark ? <>{renderMark(isChosen(i))}<PartText part="text">{row.label}</PartText></> : row.label}
        </Option>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)}>
            <Options role={role === 'radio' ? 'radiogroup' : 'group'} field={field} isArranged={!!p.render}>
                {p.render ? p.render({ options, isChosen }) : options}
            </Options>
        </m.FieldEditorFrame>
    );
}

function Options(p: { role: 'radiogroup' | 'group'; field: FieldLogic; isArranged: boolean; children: ReactNode }) {
    const options = usePart('options', getStates({ arranged: p.isArranged }));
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
