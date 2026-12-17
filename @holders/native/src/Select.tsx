import {
    c, e, getAnchorRect, getDropDownRoom, getFieldFrameProps, getOptionKey, getOptionLabel, getSelectRows,
    isSearchable, m, reactive, useEditorAction, useField, useHeldState, type SelectProps, type SelectRow,
} from '@holders/core/react';
import { useRef, useState, type ReactNode, type Ref } from 'react';
import {
    Dimensions, Pressable, ScrollView, Text, type HostInstance, type PressableProps, type ScrollViewProps,
} from 'react-native';

import { getStates, usePressed } from './Button.js';
import { usePart } from './styling.js';

/** A field whose Pressable (part `input`) shows the chosen option (part `value`) and an arrow
 *  (part `arrow`), and lists the options in a `c.Popup` when pressed: at least as wide as the
 *  field, and no taller than the room under (or above) it (see `getDropDownRoom`), so that the
 *  list (part `list`) scrolls. The list's rows are parts `option`, with the state `cursor` on the
 *  chosen one. A searchable Select (see `isSearchable`) has an `e.TextBox` (part
 *  `search`) above the list, which lists the options matching the text typed in it, best first. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const open = useHeldState(false);
    const query = useHeldState('');
    const anchor = useRef<HostInstance>(null);
    const [room, setRoom] = useState<{ maxHeight?: number; minWidth?: number }>({});
    const value = p.value.get();
    const rows = open.get() ? getSelectRows(p, query.get()) : [];
    const choose = (row: SelectRow<T>) => {
        editing.change(() => p.value.set?.(row.value));
        open.set(false);
        query.set('');
    };
    return (
        <m.Field {...getFieldFrameProps('Select', p, field)}>
            <InputPart ref={anchor} nativeID={field.controlId} role="combobox" aria-label={field.labelText}
                       aria-expanded={open.get()} aria-disabled={!field.editable} disabled={!field.editable}
                       onPress={() => {
                           setRoom(getDropDownRoom(getAnchorRect(anchor), Dimensions.get('window')));
                           open.set(true);
                       }}>
                <PartText part="value">{getRowLabel(p, findChosenRow(p, value))}</PartText>
                <PartText part="arrow">▾</PartText>
            </InputPart>
            <c.Popup open={open} anchor={anchor} style={room}>
                {isSearchable(p) && <e.TextBox value={query} labelPlacement="none" label="Search" placeholder="Search"
                                               className="search" autoFocus/>}
                <ListPart keyboardShouldPersistTaps="handled">
                    {rows.map(row =>
                        <OptionRow key={row.kind === 'option' ? 'option ' + getOptionKey(p, row.index) : row.kind}
                                   label={getRowLabel(p, row)} isChosen={Object.is(row.value, value)}
                                   onPress={() => choose(row)}/>)}
                </ListPart>
            </c.Popup>
        </m.Field>
    );
});

function InputPart(p: Omit<PressableProps, 'children'> & { ref: Ref<HostInstance>; children: ReactNode }) {
    const input = usePart('input');
    return <Pressable {...p} style={input.view}>{input.provideToView(p.children)}</Pressable>;
}

function ListPart(p: ScrollViewProps) {
    return <ScrollView {...p} style={usePart('list').view}/>;
}

function PartText(p: { part: string; children: ReactNode }) {
    const part = usePart(p.part);
    return <Text style={part.text} numberOfLines={1}>{part.provideToText(p.children)}</Text>;
}

function OptionRow(p: { label: ReactNode; isChosen: boolean; onPress(): void }) {
    const [pressed, pressEvents] = usePressed();
    const option = usePart('option', getStates({ cursor: p.isChosen, pressed }));
    return (
        <Pressable {...pressEvents} role="option" aria-selected={p.isChosen} style={option.view} onPress={p.onPress}>
            <Text style={option.font}>{option.provideToText(p.label)}</Text>
        </Pressable>
    );
}

function findChosenRow<T>(p: SelectProps<T>, value: T): SelectRow<T> | undefined {
    return getSelectRows(p, '').find(row => Object.is(row.value, value));
}

/** The label of a row of a Select: "(None)" or `noneLabel` for the "(None)" option, the option's
 *  label, or the stored value as text if it is not an option. */
function getRowLabel<T>(p: SelectProps<T>, row: SelectRow<T> | undefined): ReactNode {
    return row === undefined ? ''
        : row.kind === 'none' ? p.noneLabel ?? '(None)'
        : row.kind === 'option' ? getOptionLabel(p, row.value)
        : String(row.value);
}
