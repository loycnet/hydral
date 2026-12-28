import {
    type ArrangedChoiceProps, type CheckBoxGroupProps, type CheckBoxProps, type ElementKeyEvent, m, type RadioGroupProps,
    reactive, type SegmentedControlProps, type SwitchProps, type ToggleButtonsProps,
} from '@loyc/hydral/react';
import {
    type ChoiceRow, type FieldLogic, getChoice, getFieldFrameProps, getMultiChoice, getMultiChoiceRows, getRovingIndex,
    type UntypedEditorProps, type UntypedHolder, useBoolEditor, useEditorAction, useField,
} from '@loyc/hydral/impl';
import { useRef, type ReactNode } from 'react';

import { Box, Text } from '../../host/components.js';
import type { HostNode } from '../../host/nodes.js';
import { getStates, useFocused, usePart } from '../css/styling.js';

/** A check box: `[x]` or `[ ]` (part `mark`) in a focusable part `input`, which Space, Enter or a
 *  click toggles. Its label goes in the label column like other editors' labels, or after the box,
 *  inside the input, if `labelAfter`. */
export const CheckBox = reactive(function CheckBox(p: CheckBoxProps) {
    return renderBoolField('CheckBox', p, 'checkbox', checked => checked ? 'x' : ' ', '[', ']');
});

/** An on/off switch: a three-column part `track` with the knob ● at its end while on. */
export const Switch = reactive(function Switch(p: SwitchProps) {
    // No-break spaces, since a line's trailing spaces take no cells
    return renderBoolField('Switch', p, 'switch', checked => checked ? '\u00a0\u00a0●' : '●\u00a0\u00a0');
});

// Called unconditionally by CheckBox and Switch, so it may use hooks
function renderBoolField(type: string, p: CheckBoxProps | SwitchProps, role: 'checkbox' | 'switch',
                         getMark: (checked: boolean) => string, before = '', after = '') {
    const { editing, field, checked } = useBoolEditor(p);
    const toggle = () => editing.set(!checked);
    const isLabelAfter = p.labelAfter && p.label !== undefined && field.labelPlacement !== 'none';
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)} label={isLabelAfter ? undefined : p.label}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            <ChoiceOption {...p.tuiBox} id={field.controlId} part="input" role={role} checked={checked} field={field}
                    autoFocus={p.autoFocus} onChoose={toggle}>
                {role === 'switch'
                    ? <Text style={{ whiteSpace: 'nowrap' }}><TrackText>{getMark(checked)}</TrackText></Text>
                    : <MarkText before={before} after={after}>{getMark(checked)}</MarkText>}
                {isLabelAfter && p.label}
            </ChoiceOption>
        </m.FieldEditorFrame>
    );
}

/** Radio buttons, one per option (part `option`, with the state `checked`): `(•)` or `( )` (part
 *  `mark`) and the option's label. Only the chosen option is in the Tab order; arrow keys, Home and
 *  End move the choice, as in a browser. */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    const { rows, selectedIndex } = getChoice(p);
    return renderOptions('RadioGroup', p, 'radio', 'vertical', {
        isChosen: i => i === selectedIndex, rows, mark: ['(', '•', ')'],
    });
});

/** Joined buttons, one per option (part `option`, with the state `checked`), of which one is
 *  chosen. Only the chosen option is in the Tab order; arrow keys move the choice. */
export const SegmentedControl = reactive(function SegmentedControl<T>(p: SegmentedControlProps<T>) {
    const { rows, selectedIndex } = getChoice(p);
    return renderOptions('SegmentedControl', p, 'radio', 'ltr', {
        isChosen: i => i === selectedIndex, rows,
    });
});

/** Joined buttons that look like a SegmentedControl, any number of which can be pressed (part
 *  `option`, with the state `checked`). Each is in the Tab order; Space, Enter or a click toggles it. */
export const ToggleButtons = reactive(function ToggleButtons<T>(p: ToggleButtonsProps<T>) {
    const choice = getMultiChoice(p);
    return renderOptions('ToggleButtons', p, 'button', 'ltr', {
        isChosen: choice.isChosen, rows: getMultiChoiceRows(p, choice),
    });
});

/** Check boxes, one per option (part `option`, with the state `checked`): `[x]` or `[ ]` (part
 *  `mark`) and the option's label. */
export const CheckBoxGroup = reactive(function CheckBoxGroup<T>(p: CheckBoxGroupProps<T>) {
    const choice = getMultiChoice(p);
    return renderOptions('CheckBoxGroup', p, 'checkbox', 'vertical', {
        isChosen: choice.isChosen, rows: getMultiChoiceRows(p, choice),
        mark: ['[', 'x', ']'],
    });
});

interface OptionsInfo {
    isChosen(index: number): boolean;
    rows: ChoiceRow[];
    /** The mark before the label: [before, chosen, after]; none for buttons. */
    mark?: [string, string, string];
}

// Called unconditionally by the choice editors, so it may use hooks
function renderOptions(type: string, p: UntypedEditorProps & ArrangedChoiceProps & { value: UntypedHolder },
                       role: 'radio' | 'checkbox' | 'button', axis: 'vertical' | 'ltr', info: OptionsInfo) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const nodes = useRef<Array<HostNode | null>>([]);
    const isSingle = role === 'radio';
    const chosen = info.rows.findIndex((_, i) => info.isChosen(i));
    // In a single choice, only the chosen option (or the first) is in the Tab order
    const tabStop = Math.max(0, chosen);
    const onKeyDown = (e: ElementKeyEvent) => {
        const current = nodes.current.findIndex(node => node?.isFocused());
        // Other widgets that `render` puts among the options, such as a TextBox, use their own keys
        const getNext = (axis: 'vertical' | 'ltr') => current < 0 ? undefined
            : getRovingIndex(e.key, current, info.rows.length, axis);
        // In an arrangement by `render`, the options may be beside each other, below each other or both
        const next = getNext(axis) ?? (p.render && (getNext('ltr') ?? getNext('vertical')));
        if (next !== undefined && next !== current) {
            e.preventDefault();
            nodes.current[next]?.focus();
            if (isSingle && field.editable)
                editing.change(info.rows[next].choose);
        }
    };
    const options = info.rows.map((row, i) =>
        <ChoiceOption key={row.key} part="option" role={role} checked={info.isChosen(i)} field={field}
                id={i === tabStop ? field.controlId : undefined} nodeRef={node => nodes.current[i] = node}
                tabIndex={isSingle && i !== tabStop ? -1 : 0} autoFocus={p.autoFocus && i === tabStop}
                onChoose={() => editing.change(row.choose)}>
            {info.mark && <MarkText before={info.mark[0]} after={info.mark[2]}>
                {info.isChosen(i) ? info.mark[1] : ' '}
            </MarkText>}
            {row.label}
        </ChoiceOption>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps(type, p, field)} onKeyDown={onKeyDown}
                            states={p.render ? [...field.states, 'arranged'] : field.states}>
            {p.render ? p.render({ options, isChosen: info.isChosen }) : options}
        </m.FieldEditorFrame>
    );
}

/** A focusable box (a part of the Field's frame, with the states `checked` and `focus`) that
 *  Space, Enter or a click chooses. Bare text in it, such as its label, takes its text style. */
function ChoiceOption(p: Parameters<typeof Box>[0] & {
    part: string; checked: boolean; field: FieldLogic; onChoose(): void; nodeRef?(node: HostNode | null): void;
}) {
    const { part, checked, field, onChoose, nodeRef, ...rest } = p;
    const [focused, focusEvents] = useFocused();
    const styled = usePart(part, getStates({ checked, focus: focused }));
    return (
        <Box {...rest} ref={nodeRef} style={styled.style} aria-checked={p.role === 'button' ? undefined : checked}
             aria-pressed={p.role === 'button' ? checked : undefined} aria-disabled={!field.editable}
             tabIndex={field.disabled ? undefined : p.tabIndex ?? 0} {...focusEvents}
             onKeyDown={e => {
                 if ((e.key === ' ' || e.key === 'Enter') && !e.ctrlKey && !e.altKey) {
                     e.preventDefault();
                     onChoose();
                 }
             }}
             onClick={onChoose}>
            {styled.provideToBox(p.children)}
        </Box>
    );
}

/** A check mark or radio mark (part `mark`) between brackets. */
function MarkText(p: { before: string; after: string; children: ReactNode }) {
    const mark = usePart('mark');
    return <Text style={{ whiteSpace: 'nowrap' }}>{p.before}<Text style={mark.style}>{p.children}</Text>{p.after}</Text>;
}

/** A switch's track (part `track`). */
function TrackText(p: { children: ReactNode }) {
    const track = usePart('track');
    return <Text style={track.style}>{p.children}</Text>;
}
