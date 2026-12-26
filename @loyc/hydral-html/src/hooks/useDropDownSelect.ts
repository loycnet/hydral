import type { SelectProps } from '@loyc/hydral/react';
import {
    areOptionsEqual, getFieldFrameProps, getSelectRows, isSearchable, mergeProps, type SelectRow,
    useEditorAction, useField, useSelectPopup,
} from '@loyc/hydral/impl';
import { useRef } from 'react';

import { getControlAttributes } from './editorAttributes.js';
import { useDropDown } from './useDropDown.js';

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
