import { t } from '@loyc/hydral';
import {
    c, e, mergeProps, mergeRefs, reactive, stringifyValue, useComboBoxList, useField, useTextEditing,
    type ComboBoxProps,
} from '@loyc/hydral/react';
import { useRef } from 'react';

import type { HostNode } from '../host/nodes.js';
import { useDropDown } from './dropDown.js';
import { PartText } from './styling.js';
import { renderTextField } from './TextBox.js';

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
    return renderTextField('ComboBox', mergeProps(p, list.popup.frameEvents), {
        ...editing,
        onTextChange(text: string) {
            editing.onTextChange(text);
            list.onType(text);
        },
    }, field, {
        role: 'combobox', ...app, ref: mergeRefs(input, app?.ref),
        onKeyDown(e) {
            app?.onKeyDown?.(e);
            list.popup.onKeyDown(e); // before the text box, so that Escape closes the list first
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
            <c.Popup open={list.popup.open} anchor={dropDown.anchor} style={dropDown.style}
                     {...list.popup.popupEvents}>
                <e.ListBox<T> id={field.controlId + '-list'} options={list.suggestions} value={list.highlight}
                              cursor={list.cursor} focusable={false} label={p.label} labelPlacement="none"
                              optionKey={p.optionKey} equals={p.equals} optionLabel={getLabel} onPick={list.pick}/>
            </c.Popup>
        </>,
    });
});
