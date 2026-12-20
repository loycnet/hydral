import { t } from '@holders/core';
import {
    c, e, mergeRefs, reactive, stringifyValue, useComboBoxList, useField, useTextEditing, type ComboBoxProps,
} from '@holders/core/react';
import { useRef } from 'react';

import type { HostNode } from '../host/nodes.js';
import { useDropDown } from './dropDown.js';
import { PartText } from './styling.js';
import { renderTextField } from './TextBox.js';

/** The rows that PageDown and PageUp move through a ComboBox's suggestions. */
const pageSize = 8;

/** A text box whose options are suggestions: a TextBox (its style extends `TextBox`) whose
 *  TextInput has the role `combobox`, with ▾ (part `arrow`) after it. Typing stores the text as a
 *  TextBox does, and lists the options that match the text, best first, in an `e.ListBox` in a
 *  `c.Popup` whose style extends `DropDown`; ArrowDown (or a click on the arrow) lists every
 *  option. While the list is open, ArrowDown and ArrowUp move through it, Enter or a click stores a
 *  suggestion, and Escape closes the list (and then, as in a TextBox, reverts unsaved text). The
 *  focus stays in the text box (see `useComboBoxList`). */
export const ComboBox = reactive(function ComboBox<T = string>(p: ComboBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const input = useRef<HostNode>(null);
    const dropDown = useDropDown(input);
    const list = useComboBoxList(p, editing, field.editable, dropDown);
    const isOpen = list.isOpen;
    const app = p.tuiInput;
    const getLabel = (option: T) => p.optionLabel ? p.optionLabel(option) : stringifyValue(p, option);
    return renderTextField('ComboBox', p, {
        ...editing,
        onTextChange(text: string) {
            editing.onTextChange(text);
            list.onType(text);
        },
        onBlur() {
            editing.onBlur();
            dropDown.open.set(false);
        },
    }, field, {
        role: 'combobox', ...app, ref: mergeRefs(input, app?.ref),
        onKeyDown(e) {
            app?.onKeyDown?.(e);
            if (!e.defaultPrevented && list.onKey(e.key, pageSize))
                e.preventDefault(); // so that Escape closes the list before it reverts the text
        },
    }, {
        after: <>
            <PartText part="arrow" aria-label={t('Show suggestions')}
                      onPointerDown={e => e.preventDefault()} // keeps the focus where it is
                      onClick={() => {
                          if (isOpen)
                              dropDown.open.set(false);
                          else if (field.editable) {
                              input.current?.focus();
                              list.showAll();
                          }
                      }}>
                ▾
            </PartText>
            <c.Popup open={{ get: () => isOpen, set: open => dropDown.open.set(open) }} anchor={dropDown.anchor}
                     style={dropDown.style}>
                <e.ListBox<T> id={field.controlId + '-list'} options={list.suggestions} value={list.highlight}
                              cursor={list.cursor} focusable={false} label={p.label} labelPlacement="none"
                              optionKey={p.optionKey} equals={p.equals} optionLabel={getLabel} onPick={list.pick}/>
            </c.Popup>
        </>,
    });
});
