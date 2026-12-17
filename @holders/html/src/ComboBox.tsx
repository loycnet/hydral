import type { Holder } from '@holders/core';
import {
    c, e, findMatches, getListKeyTarget, m, reactive, stringifyValue, useField, useHeldState, useTextEditing,
    type ComboBoxProps,
} from '@holders/core/react';
import { useRef, type KeyboardEvent } from 'react';

import { useDropDown } from './dropDown.js';
import { getControlAttributes, getFieldFrameProps } from './Field.js';
import { getListOptionId } from './ListBox.js';
import { mergeRefs } from './refs.js';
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
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const input = useRef<HTMLInputElement>(null);
    const dropDown = useDropDown(input);
    /** The text typed since the list opened, which suggestions must match; undefined lists all. */
    const query = useHeldState<string | undefined>(undefined);
    const cursor = useHeldState(-1);
    const typed = query.get();
    const getText = (option: T) => stringifyValue(p, option);
    const suggestions = typed === undefined ? p.options : findMatches(typed, p.options, getText);
    const cursorIndex = Math.min(cursor.get(), suggestions.length - 1);
    const isOpen = dropDown.open.get() && suggestions.length > 0;
    const listId = field.controlId + '-list';
    const cursorId = isOpen && cursorIndex >= 0 ? getListOptionId(listId, cursorIndex) : undefined;
    const app = p.htmlInput;
    // The suggestion of the cursor is highlighted (or the value, if the cursor is on none)
    const highlight: Holder<T> = {
        get: () => cursorIndex >= 0 ? suggestions[cursorIndex] : p.value.get(),
        set: option => cursor.set(suggestions.indexOf(option)),
    };
    return (
        <m.Field {...getFieldFrameProps('ComboBox', p, field)}>
            <input type="text" role="combobox" aria-autocomplete="list" aria-expanded={isOpen}
                   aria-controls={isOpen ? listId : undefined}
                   aria-activedescendant={cursorId}
                   {...app} {...getControlAttributes(p, field)} ref={mergeRefs(input, app?.ref)}
                   {...getTextEvents(editing, {
                       ...app,
                       onChange(e) {
                           app?.onChange?.(e);
                           query.set(e.target.value);
                           cursor.set(-1);
                           if (!dropDown.open.get() && field.editable)
                               dropDown.show();
                       },
                       onBlur(e) {
                           app?.onBlur?.(e);
                           dropDown.open.set(false);
                       },
                       onKeyDown(e) {
                           app?.onKeyDown?.(e);
                           if (!e.defaultPrevented)
                               onKeyDown(e);
                       },
                   })}
                   className={partClass('input')} value={editing.text} placeholder={p.placeholder}
                   readOnly={field.readOnly} disabled={field.disabled} autoFocus={p.autoFocus}/>
            <button type="button" tabIndex={-1} aria-hidden="true" className={partClass('arrow')}
                    disabled={!field.editable} onMouseDown={e => e.preventDefault()}
                    onClick={() => isOpen ? dropDown.open.set(false) : showAll()}>▾</button>
            <c.Popup open={{ get: () => isOpen, set: open => dropDown.open.set(open) }} anchor={dropDown.anchor}
                     className="h-DropDown" style={dropDown.style}>
                <e.ListBox<T> id={listId} options={suggestions} value={highlight} cursor={cursor} focusable={false}
                              label={p.label} labelPlacement="none" optionKey={p.optionKey}
                              optionLabel={option => p.optionLabel ? p.optionLabel(option) : getText(option)}
                              onPick={pick}/>
            </c.Popup>
        </m.Field>
    );

    function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        const isMove = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(e.key);
        if (isMove && !isOpen && field.editable) {
            e.preventDefault();
            showAll();
        } else if (isMove && isOpen) {
            e.preventDefault();
            // Moving up from the first suggestion returns to the typed text
            const target = getListKeyTarget(e.key, cursorIndex, suggestions.length, pageSize);
            cursor.set(target ?? (e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : cursorIndex));
        } else if (e.key === 'Enter' && isOpen && cursorIndex >= 0) {
            e.preventDefault();
            pick(suggestions[cursorIndex]);
        } else if (e.key === 'Escape' && isOpen) {
            e.preventDefault(); // closes the list before Escape reverts the text
            dropDown.open.set(false);
        }
    }

    /** Lists every option, with the cursor on the value. */
    function showAll() {
        input.current?.focus();
        query.set(undefined);
        cursor.set(p.options.findIndex(option => Object.is(option, p.value.get())));
        dropDown.show();
    }

    function pick(option: T) {
        editing.store(option);
        dropDown.open.set(false);
    }
});
