import { t } from '@loyc/hydral';
import { c, e, m, reactive, type SelectProps } from '@loyc/hydral/react';
import {
    areOptionsEqual, getEdgeRect, getFieldFrameProps, getNoneLabel, getOptionLabel, getSelectRowKey, getSelectRows,
    isSearchable, type SelectRow, useEditorAction, useField, useSelectSearch,
} from '@loyc/hydral/impl';
import { useRef, type ReactNode, type Ref } from 'react';
import { type HostInstance, type PressableProps } from 'react-native';

import { Pressable } from '../basics/animatable.js';
import { useDropDown } from '../hooks/useDropDown.js';
import { PartText, usePart } from '../css/styling.js';
import { claimTap } from '../hooks/events.js';

/** A field whose Pressable (part `input`) shows the chosen option (part `value`) and an arrow
 *  (part `arrow`), and lists the options in an `e.ListBox` in a `c.Popup` that counts as a
 *  `DropDown` when pressed: at least as wide as the field, and no taller than the room under (or
 *  above) it (see `getDropDownRoom`), so that the list scrolls. The "(None)" row and a stored
 *  value that is not an option are parts `none` and `unlisted` of their rows. A searchable Select
 *  (see `isSearchable`) has an `e.TextBox` (class `search`) above the list, which lists the options
 *  matching the text typed in it, best first. Enter chooses the first match. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const anchor = useRef<HostInstance>(null);
    const dropDown = useDropDown(() => getEdgeRect(anchor));
    const value = p.value.get();
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('Select', p, field)}>
            <InputPart ref={anchor} nativeID={field.controlId} role="combobox" aria-label={field.labelText}
                       aria-expanded={dropDown.open.get()} aria-disabled={!field.editable} disabled={!field.editable}
                       onPress={claimTap(dropDown.show)}>
                <PartText part="value">{getRowLabel(p, findChosenRow(p, value))}</PartText>
                <PartText part="arrow" aria-hidden>▾</PartText>
            </InputPart>
            <c.Popup open={dropDown.open} anchor={anchor} style={dropDown.style}>
                <SelectList {...p} choose={row => {
                    editing.set(row.value);
                    dropDown.open.set(false);
                }}/>
            </c.Popup>
        </m.FieldEditorFrame>
    );
});

/** The content of an open Select: the search box, if it is searchable, and the list of its rows,
 *  whose highlighted row is the row of the cursor. */
// The search box does not take the focus when the list opens, as it does in the HTML head: on a
// touch screen, the soft keyboard would then cover much of the list, and it shrinks the Modal's
// window, which pushed the list off the screen under a field near the bottom of the window
const SelectList = reactive(function SelectList<T>(p: SelectProps<T> & { choose(row: SelectRow<T>): void }) {
    const { query, rows, cursor, cursorIndex, highlight, choose } = useSelectSearch(p, '');
    const isSearching = isSearchable(p);
    return (
        <>
            {isSearching && <e.TextBox value={query} labelPlacement="none" label={t('Search')} placeholder={t('Search')}
                                       className="search"
                                       nativeTextInput={{
                                           autoCorrect: false,
                                           onSubmitEditing: () => rows[cursorIndex] && choose(rows[cursorIndex]),
                                       }}/>}
            <e.ListBox<SelectRow<T> | undefined> list={rows} value={highlight} cursor={cursor} label={p.label}
                                                labelPlacement="none"
                                                getKey={row => row ? getSelectRowKey(p, row) : ''}
                                                getLabel={row => getRowLabel(p, row)}
                                                onPick={row => row && choose(row)}/>
            {isSearching && !rows.some(row => row.kind === 'option')
                && <PartText part="empty">{t('No matches')}</PartText>}
        </>
    );
});

function InputPart(p: Omit<PressableProps, 'children'> & { ref: Ref<HostInstance>; children: ReactNode }) {
    const input = usePart('input');
    return <Pressable {...p} style={input.view}>{input.provideToView(p.children)}</Pressable>;
}

/** Finds the row for the stored value, including the "(None)" or unlisted row. */
function findChosenRow<T>(p: SelectProps<T>, value: T): SelectRow<T> | undefined {
    return getSelectRows(p, '').find(row => areOptionsEqual(p, row.value, value));
}

/** The label of a row of a Select: the option's label, or else "(None)" (or `noneLabel`) for the
 *  "(None)" option, or the stored value as text if it is not an option, as a part `none` or
 *  `unlisted`. */
function getRowLabel<T>(p: SelectProps<T>, row: SelectRow<T> | undefined): ReactNode {
    return row === undefined ? ''
        : row.kind === 'option' ? getOptionLabel(p, row.value)
        : <PartText part={row.kind}>{row.kind === 'none' ? getNoneLabel(p) : String(row.value)}</PartText>;
}
