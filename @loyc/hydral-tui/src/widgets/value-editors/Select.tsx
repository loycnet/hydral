import { t } from '@loyc/hydral';
import { c, e, m, reactive, type SelectProps } from '@loyc/hydral/react';
import {
    areOptionsEqual, type FieldPopupLogic, getFieldFrameProps, getListOptionId, getNoneLabel, getOptionLabel,
    getSelectRowKey, getSelectRows, isSearchable, mergeProps, mergeRefs, type SelectRow, useEditorAction, useField,
    usePopupContent, useSelectPopup, useSelectSearch,
} from '@loyc/hydral/impl';
import { useRef, type ReactNode } from 'react';

import type { HostNode } from '../../host/nodes.js';
import { useDropDown } from '../hooks/useDropDown.js';
import { PartBox, PartText } from '../css/styling.js';

/** A choice of options in a drop-down list: a focusable part `input` (on the field's background)
 *  shows the chosen option (part `text`) and ▾ (part `arrow`). Enter, Space, ArrowDown, ArrowUp or
 *  a click opens the list, an `e.ListBox` in a `c.Popup` whose style extends `DropDown`, under the
 *  field (or above it, if there is more room there), no taller than the room there. The field
 *  keeps the focus (see `useSelectPopup`): arrow keys move through the list, Enter, Space or a
 *  click on a row chooses it, and Escape closes the list. If the Select is searchable (see
 *  `isSearchable`), a search box (an `e.TextBox`) above the list lists the options that match
 *  what is typed on the field (or in the box), best first. */
export const Select = reactive(function Select<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const input = useRef<HostNode>(null);
    const dropDown = useDropDown(input);
    const select = useSelectPopup(p, dropDown, field.editable);
    const popup = select.popup;
    const value = p.value.get();
    const chosen = getSelectRows(p, '').find(row => areOptionsEqual(p, row.value, value));
    const app = p.tuiInput;
    return (
        <m.FieldEditorFrame {...mergeProps(getFieldFrameProps('Select', p, field), popup.frameEvents)}>
            <PartBox part="input" id={field.controlId} aria-label={field.labelText} {...popup.controlAria}
                     aria-disabled={!field.editable} tabIndex={field.editable ? 0 : undefined} autoFocus={p.autoFocus}
                     {...mergeProps(app, {}, { onClick: select.toggle, onKeyDown: select.onKeyDown })}
                     ref={mergeRefs(input, app?.ref)}>
                <PartText part="text">{chosen && getSelectRowLabel(p, chosen)}</PartText>
                <PartText part="arrow" aria-hidden>▾</PartText>
            </PartBox>
            <c.Popup open={dropDown.open} anchor={dropDown.anchor} style={dropDown.style} {...popup.popupEvents}>
                <SelectList {...p} searchable={isSearchable(p)} initialQuery={select.initialQuery} popup={popup}
                            listId={field.controlId + '-list'}
                            choose={row => {
                                editing.set(row.value);
                                dropDown.open.set(false);
                            }}/>
            </c.Popup>
        </m.FieldEditorFrame>
    );
});

type SelectListProps<T> = SelectProps<T> & {
    initialQuery: string;
    popup: FieldPopupLogic;
    listId: string;
    choose(row: SelectRow<T>): void;
};

/** The content of an open Select: the search box (an `e.TextBox`, if `searchable`), the list of its
 *  rows (an `e.ListBox`, which does not take the focus), and "No matches" (part `empty`) when the
 *  search matches no option. The field passes them keys (see `useSelectSearch`), and so does the
 *  search box if a click focuses it. */
const SelectList = reactive(function SelectList<T>(p: SelectListProps<T>) {
    const search = useSelectSearch(p, p.initialQuery);
    const { query, rows, cursor, cursorIndex, highlight, choose } = search;
    usePopupContent(p.popup, search.onKey, cursorIndex >= 0 ? getListOptionId(p.listId, cursorIndex) : undefined);
    return (
        <>
            {p.searchable &&
                <e.TextBox value={query} label={t('Search')} labelPlacement="none" placeholder={t('Search')}
                           tuiInput={{ onKeyDown: e => search.onSearchBoxKey(e, close) }}/>}
            <e.ListBox<SelectRow<T> | undefined> id={p.listId} list={rows} value={highlight} cursor={cursor}
                                                focusable={false}
                                                label={p.label} labelPlacement="none"
                                                getKey={row => row ? getSelectRowKey(p, row) : ''}
                                                getLabel={row => row && getSelectRowLabel(p, row)}
                                                onPick={row => row && choose(row)}/>
            {p.searchable && !rows.some(row => row.kind === 'option')
                && <PartText part="empty">{t('No matches')}</PartText>}
        </>
    );

    function close() {
        p.popup.open.set(false);
    }
});

/** Gets the label of a row of a Select: an option's label, "(None)" (or `noneLabel`), or the
 *  stored value that is not among the options, in a part named after the row's kind (`none`,
 *  `unlisted`). */
function getSelectRowLabel<T>(p: SelectProps<T>, row: SelectRow<T>): ReactNode {
    return row.kind === 'option' ? getOptionLabel(p, row.value)
        : <PartText part={row.kind}>{row.kind === 'none' ? getNoneLabel(p) : String(row.value)}</PartText>;
}
