import {
    c, e, m, mergeRefs, reactive, stringifyValue, useComboBoxList, useField, useTextEditing, type ComboBoxProps,
} from '@holders/core/react';
import { useRef, type MouseEvent } from 'react';

import { useDropDown } from './dropDown.js';
import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { getListOptionId } from './ListBox.js';
import { partClass } from './styling.js';
import { getTextEvents } from './TextBox.js';

/** The rows that PageDown and PageUp move through a ComboBox's suggestions. */
const pageSize = 8;

/** A text box whose options are suggestions. Typing stores the text as a TextBox does, and lists
 *  the options that match the text, best first, in an `e.ListBox` in a `c.Popup` with the class
 *  `h-DropDown`; ArrowDown (or the arrow button, part `arrow`) lists every option. While the list
 *  is open, ArrowDown and ArrowUp move through it, Enter or a click stores a suggestion, and Escape
 *  closes the list (and then, as in a TextBox, reverts unsaved text). The focus stays in the text
 *  box, whose `aria-activedescendant` names the suggestion of the cursor. */
export const ComboBox = reactive(function ComboBox<T = string>(p: ComboBoxProps<T>) {
    const comboBox = useComboBox(p);
    const field = comboBox.field;
    return (
        <m.Field {...getFieldFrameProps('ComboBox', p, field)}>
            <input type="text" {...comboBox.inputProps} className={partClass('input')}/>
            <button type="button" tabIndex={-1} aria-hidden="true" className={partClass('arrow')}
                    {...comboBox.arrowProps}>▾</button>
            <c.Popup {...comboBox.popupProps}>
                <e.ListBox<T> {...comboBox.listProps}/>
            </c.Popup>
        </m.Field>
    );
});

/** The behavior of a ComboBox, for heads that render it: give its `<input>` `inputProps`, its
 *  arrow button `arrowProps`, and render a `c.Popup` with `popupProps` holding an `e.ListBox` with
 *  `listProps`. */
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
                onBlur(e) {
                    app?.onBlur?.(e);
                    dropDown.open.set(false);
                },
                onKeyDown(e) {
                    app?.onKeyDown?.(e);
                    if (!e.defaultPrevented && list.onKey(e.key, pageSize))
                        e.preventDefault(); // so that Escape closes the list before it reverts the text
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
            open: { get: () => isOpen, set: (open: boolean) => dropDown.open.set(open) },
            anchor: dropDown.anchor, className: 'h-DropDown', style: dropDown.style,
        },
        listProps: {
            id: listId, options: list.suggestions, value: list.highlight, cursor: list.cursor, focusable: false,
            label: p.label, labelPlacement: 'none' as const, optionKey: p.optionKey, equals: p.equals,
            optionLabel: (option: T) => p.optionLabel ? p.optionLabel(option) : stringifyValue(p, option),
            onPick: list.pick,
        },
    };

    /** Lists every option, focusing the text box. */
    function showAll() {
        input.current?.focus();
        list.showAll();
    }
}
