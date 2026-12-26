import { t } from '@loyc/hydral';
import { c, e, m, reactive, type SelectProps } from '@loyc/hydral/react';
import {
    areOptionsEqual, type FieldPopupLogic, getListOptionId, getNoneLabel, getOptionLabel, getOptionText,
    getSelectRowKey, getSelectRows, isSearchable, mergeProps, type SelectRow, useEditorAction, useField,
    usePopupContent, useSelectPopup, useSelectSearch,
} from '@loyc/hydral/impl';
import { useRef, type ReactNode } from 'react';

import { dropDownCss, framedEditorCss, selectCss, selectPickerCss } from './css.js';
import { useDropDown } from './dropDown.js';
import { getControlAttributes, getFieldFrameProps } from './FieldEditorFrame.js';
import { installCss, partClass } from './styling.js';

/** A Select whose options appear in a drop-down list, under a button (part `picker`) that shows
 *  the chosen option and keeps the focus (see `useSelectPopup`). The list is an `e.ListBox` in a
 *  `c.Popup` with the class `h-DropDown`. If the Select is `searchable`, a search box (an
 *  `e.TextBox`) above the list lists the options that match what is typed on the button (or in the
 *  box), best first. Arrow keys move through the list, Enter, Space or a click on a row chooses
 *  the row, and Escape closes the list. The list's height is capped to the room below the field,
 *  or above it if there is more room there. */
export const DropDownSelect = reactive(function DropDownSelect<T>(p: SelectProps<T>) {
    installCss(framedEditorCss, selectCss, selectPickerCss, dropDownCss);
    const select = useDropDownSelect(p);
    return (
        <m.FieldEditorFrame {...select.frameProps}>
            <button type="button" {...select.pickerProps} className={`${partClass('input')} ${partClass('picker')}`}>
                <span className={partClass('text')}>{select.chosen && getSelectRowLabel(p, select.chosen)}</span>
                <span className={partClass('arrow')} aria-hidden="true">▾</span>
            </button>
            <c.Popup {...select.popupProps}>
                <SelectList {...select.listProps}/>
            </c.Popup>
        </m.FieldEditorFrame>
    );
});

/** The behavior of a DropDownSelect, for heads that render it: give its `m.FieldEditorFrame` `frameProps`,
 *  the picker (the element that shows the `chosen` row, and that has the focus) `pickerProps`, and
 *  render a `c.Popup` with `popupProps` holding a `SelectList` with `listProps`. */
export function useDropDownSelect<T>(p: SelectProps<T>) {
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const picker = useRef<HTMLElement>(null);
    const dropDown = useDropDown(picker);
    const select = useSelectPopup(p, dropDown, field.editable);
    const popup = select.popup;
    const value = p.value.get();
    const listId = field.controlId + '-list';
    return {
        field,
        frameProps: mergeProps(getFieldFrameProps('Select', p, field), popup.frameEvents),
        chosen: getSelectRows(p, '').find(row => areOptionsEqual(p, row.value, value)),
        pickerProps: {
            ...getControlAttributes(p, field), ...popup.controlAria,
            ref: (element: HTMLElement | null) => { picker.current = element; },
            'aria-controls': dropDown.open.get() ? listId : undefined, disabled: !field.editable,
            autoFocus: p.autoFocus, onClick: select.toggle, onKeyDown: select.onKeyDown,
        },
        popupProps: {
            open: dropDown.open, anchor: dropDown.anchor, className: 'h-DropDown', style: dropDown.style,
            ...popup.popupEvents,
        },
        listProps: {
            ...p, searchable: isSearchable(p), listId, initialQuery: select.initialQuery, popup,
            choose(row: SelectRow<T>) {
                editing.set(row.value);
                dropDown.open.set(false);
            },
        },
    };
}

/** Props of `SelectList`. */
export type SelectListProps<T> = SelectProps<T> & {
    listId: string;
    initialQuery: string;
    /** The popup that holds the list, whose field passes it keys. */
    popup: FieldPopupLogic;
    choose(row: SelectRow<T>): void;
};

/** The content of an open DropDownSelect: the search box (an `e.TextBox`), and the list of its rows
 *  (an `e.ListBox`), which other heads built on this one reuse with their own drop-down button.
 *  Neither is a tab stop; the field passes them keys (see `useSelectSearch`), and so does the
 *  search box if a click focuses it. */
export const SelectList = reactive(function SelectList<T>(p: SelectListProps<T>) {
    const search = useSelectSearch(p, p.initialQuery);
    const { query, rows, cursor, cursorIndex, highlight, choose } = search;
    usePopupContent(p.popup, search.onKey, cursorIndex >= 0 ? getListOptionId(p.listId, cursorIndex) : undefined);
    return (
        <>
            {p.searchable &&
                <e.TextBox value={query} label={t('Search')} labelPlacement="none" placeholder={t('Search')}
                           htmlInput={{ tabIndex: -1, autoComplete: 'off',
                                        onKeyDown: e => search.onSearchBoxKey(e, close) }}/>}
            <e.ListBox<SelectRow<T> | undefined> id={p.listId} list={rows} value={highlight} cursor={cursor}
                                                label={p.label} labelPlacement="none" focusable={false}
                                                getKey={row => row ? getSelectRowKey(p, row) : ''}
                                                getLabel={row => row && getSelectRowLabel(p, row)}
                                                onPick={row => row && choose(row)}/>
            {p.searchable && !rows.some(row => row.kind === 'option')
                && <div className={partClass('empty')}>{t('No matches')}</div>}
        </>
    );

    function close() {
        p.popup.open.set(false);
    }
});

/** Gets the label of a row of a Select: an option's label, "(None)" (or `noneLabel`), or the stored
 *  value that is not among the options. */
export function getSelectRowLabel<T>(p: SelectProps<T>, row: SelectRow<T>): ReactNode {
    const text = row.kind === 'none' ? getNoneLabel(p) : String(row.value);
    return row.kind === 'option' ? getOptionLabel(p, row.value) : <span className={partClass(row.kind)}>{text}</span>;
}

/** Gets the text of a row of a Select, for a native `<option>`. */
export function getSelectRowText<T>(p: SelectProps<T>, row: SelectRow<T>): string {
    const noneLabel = getNoneLabel(p);
    return row.kind === 'option' ? getOptionText(p, row.value) : row.kind === 'unlisted' ? String(row.value)
        : typeof noneLabel === 'string' ? noneLabel : t('(None)');
}
