import type { ComboBoxProps } from '@loyc/hydral/react';
import {
    getFieldFrameProps, getListOptionId, mergeProps, mergeRefs, stringifyValue, useComboBoxList, useField,
    useTextEditing,
} from '@loyc/hydral/impl';
import { useRef, type MouseEvent } from 'react';

import { getControlAttributes, getTextEvents } from './editorAttributes.js';
import { useDropDown } from './useDropDown.js';

/** The behavior of a ComboBox, for heads that render it: give its `m.FieldEditorFrame` `frameProps`, its
 *  `<input>` `inputProps`, its arrow button `arrowProps`, and render a `c.Popup` with `popupProps`
 *  holding an `e.ListBox` with `listProps`. */
export function useComboBox<T>(p: ComboBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const input = useRef<HTMLInputElement>(null);
    const dropDown = useDropDown(input);
    const list = useComboBoxList(p, editing, field.editable, dropDown);
    const isOpen = list.isOpen;
    const listId = field.controlId + '-list';
    const cursorId = isOpen && list.cursorIndex >= 0 ? getListOptionId(listId, list.cursorIndex) : undefined;
    const app = p.htmlInput;
    return {
        field,
        frameProps: mergeProps(getFieldFrameProps('ComboBox', p, field), list.popup.frameEvents),
        inputProps: {
            role: 'combobox', 'aria-autocomplete': 'list' as const, 'aria-expanded': isOpen,
            'aria-controls': isOpen ? listId : undefined, 'aria-activedescendant': cursorId,
            ...app, ...getControlAttributes(p, field), ref: mergeRefs(input, app?.ref),
            ...getTextEvents(editing, {
                ...app,
                onChange(e) {
                    app?.onChange?.(e);
                    list.onType(e.target.value);
                },
                onKeyDown(e) {
                    app?.onKeyDown?.(e);
                    list.popup.onKeyDown(e); // before the text box, so that Escape closes the list first
                },
            }),
            value: editing.text, placeholder: p.placeholder, readOnly: field.readOnly, disabled: field.disabled,
            autoFocus: p.autoFocus,
        },
        arrowProps: {
            disabled: !field.editable,
            onMouseDown: (e: MouseEvent) => e.preventDefault(),
            onClick: () => isOpen ? dropDown.open.set(false) : showAll(),
        },
        popupProps: {
            open: list.popup.open, anchor: dropDown.anchor, className: 'h-DropDown', style: dropDown.style,
            ...list.popup.popupEvents,
        },
        listProps: {
            id: listId, list: list.suggestions, value: list.highlight, cursor: list.cursor, focusable: false,
            label: p.label, labelPlacement: 'none' as const, getKey: p.getKey, equals: p.equals,
            getLabel: (option: T) => p.getLabel ? p.getLabel(option) : stringifyValue(p, option),
            onPick: list.pick,
        },
    };

    /** Lists every option, focusing the text box. */
    function showAll() {
        input.current?.focus();
        list.showAll();
    }
}
