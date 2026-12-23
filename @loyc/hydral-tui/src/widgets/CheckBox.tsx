import {
    getChoice, getFieldFrameProps, getMultiChoice, getRovingIndex, m, reactive, useEditorAction, useField,
    type CheckBoxGroupProps, type CheckBoxProps, type FieldState, type RadioGroupProps, type SegmentedControlProps,
    type SwitchProps, type ToggleButtonsProps, type UntypedEditorProps, type UntypedHolder, type WidgetKeyEvent,
} from '@loyc/hydral/react';
import { useRef, type ReactNode } from 'react';

import { Box, Text } from '../host/components.js';
import type { HostNode } from '../host/nodes.js';
import { getStates, useFocused, usePart } from './styling.js';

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
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const checked = !!p.value.get();
    const toggle = () => editing.set(!checked);
    const isLabelAfter = p.labelAfter && p.label !== undefined && field.labelPlacement !== 'none';
    return (
        <m.Field {...getFieldFrameProps(type, p, field)} label={isLabelAfter ? undefined : p.label}
                 states={checked ? [...field.states, 'checked'] : field.states}>
            <Choice {...p.tuiBox} id={field.controlId} part="input" role={role} checked={checked} field={field}
                    autoFocus={p.autoFocus} onChoose={toggle}>
                {role === 'switch'
                    ? <Text style={{ whiteSpace: 'nowrap' }}><TrackText>{getMark(checked)}</TrackText></Text>
                    : <MarkText before={before} after={after}>{getMark(checked)}</MarkText>}
                {isLabelAfter && p.label}
            </Choice>
        </m.Field>
    );
}

/** Radio buttons, one per option (part `option`, with the state `checked`): `(•)` or `( )` (part
 *  `mark`) and the option's label. Only the chosen option is in the Tab order; arrow keys, Home and
 *  End move the choice, as in a browser. */
export const RadioGroup = reactive(function RadioGroup<T>(p: RadioGroupProps<T>) {
    const choice = getChoice(p);
    return renderOptions('RadioGroup', p, 'radio', 'vertical', {
        isChosen: i => i === choice.selectedIndex, choose: i => choice.choose(i), labels: p.options.map(choice.getLabel),
        keys: choice.keys, mark: ['(', '•', ')'],
    });
});

/** Joined buttons, one per option (part `option`, with the state `checked`), of which one is
 *  chosen. Only the chosen option is in the Tab order; arrow keys move the choice. */
export const SegmentedControl = reactive(function SegmentedControl<T>(p: SegmentedControlProps<T>) {
    const choice = getChoice(p);
    return renderOptions('SegmentedControl', p, 'radio', 'ltr', {
        isChosen: i => i === choice.selectedIndex, choose: i => choice.choose(i), labels: p.options.map(choice.getLabel),
        keys: choice.keys,
    });
});

/** Joined buttons that look like a SegmentedControl, any number of which can be pressed (part
 *  `option`, with the state `checked`). Each is in the Tab order; Space, Enter or a click toggles it. */
export const ToggleButtons = reactive(function ToggleButtons<T>(p: ToggleButtonsProps<T>) {
    const choice = getMultiChoice(p);
    return renderOptions('ToggleButtons', p, 'button', 'ltr', {
        isChosen: choice.isChosen, choose: choice.toggle, labels: p.options.map(choice.getLabel),
        keys: p.options.map((option, i) => p.optionKey?.(option, i) ?? String(i)),
    });
});

/** Check boxes, one per option (part `option`, with the state `checked`): `[x]` or `[ ]` (part
 *  `mark`) and the option's label. */
export const CheckBoxGroup = reactive(function CheckBoxGroup<T>(p: CheckBoxGroupProps<T>) {
    const choice = getMultiChoice(p);
    return renderOptions('CheckBoxGroup', p, 'checkbox', 'vertical', {
        isChosen: choice.isChosen, choose: choice.toggle, labels: p.options.map(choice.getLabel),
        keys: p.options.map((option, i) => p.optionKey?.(option, i) ?? String(i)),
        mark: ['[', 'x', ']'],
    });
});

interface OptionsInfo {
    isChosen(index: number): boolean;
    choose(index: number): void;
    labels: ReactNode[];
    keys: string[];
    /** The mark before the label: [before, chosen, after]; none for buttons. */
    mark?: [string, string, string];
}

// Called unconditionally by the choice editors, so it may use hooks
function renderOptions(type: string, p: UntypedEditorProps & { value: UntypedHolder },
                       role: 'radio' | 'checkbox' | 'button', axis: 'vertical' | 'ltr', info: OptionsInfo) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const nodes = useRef<Array<HostNode | null>>([]);
    const isSingle = role === 'radio';
    const chosen = info.labels.findIndex((_, i) => info.isChosen(i));
    // In a single choice, only the chosen option (or the first) is in the Tab order
    const tabStop = Math.max(0, chosen);
    const onKeyDown = (e: WidgetKeyEvent) => {
        const current = nodes.current.findIndex(node => node?.isFocused());
        const next = getRovingIndex(e.key, current < 0 ? tabStop : current, info.labels.length, axis);
        if (next !== undefined && next !== current) {
            e.preventDefault();
            nodes.current[next]?.focus();
            if (isSingle && field.editable)
                editing.change(() => info.choose(next));
        }
    };
    return (
        <m.Field {...getFieldFrameProps(type, p, field)} onKeyDown={onKeyDown}>
            {info.labels.map((label, i) =>
                <Choice key={info.keys[i]} part="option" role={role} checked={info.isChosen(i)} field={field}
                        id={i === tabStop ? field.controlId : undefined} nodeRef={node => nodes.current[i] = node}
                        tabIndex={isSingle && i !== tabStop ? -1 : 0} autoFocus={p.autoFocus && i === tabStop}
                        onChoose={() => editing.change(() => info.choose(i))}>
                    {info.mark && <MarkText before={info.mark[0]} after={info.mark[2]}>
                        {info.isChosen(i) ? info.mark[1] : ' '}
                    </MarkText>}
                    {label}
                </Choice>)}
        </m.Field>
    );
}

/** A focusable box (a part of the Field's frame, with the states `checked` and `focus`) that
 *  Space, Enter or a click chooses. Bare text in it, such as its label, takes its text style. */
function Choice(p: Parameters<typeof Box>[0] & {
    part: string; checked: boolean; field: FieldState; onChoose(): void; nodeRef?(node: HostNode | null): void;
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
