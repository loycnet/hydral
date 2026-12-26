import {
    c, e, m, reactive, type ComboBoxProps, type Editors, type ListBoxProps,
} from '@loyc/hydral/react';
import { getFieldFrameProps, useComboBox, useListBox } from '@loyc/hydral-html';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import ListItemButton from '@mui/material/ListItemButton';
import Paper from '@mui/material/Paper';
import type { MouseEvent } from 'react';

import { getInputProps } from '../panels/FieldEditorFrame.js';
import { Input } from './Input.js';
import { ArrowDropDownIcon } from '../css/icons.js';

/** The height assumed for rows that a virtualized list has not measured yet: a dense
 *  `ListItemButton` of one line. */
const defaultRowHeight = 32;

/** A list of options to choose one or several of: an outlined MUI `Paper`
 *  (part `list`, with the role `listbox`, which scrolls and has the focus) of dense
 *  `ListItemButton`s (parts `option`), which are `selected` when chosen and look focused at the
 *  keyboard cursor. A virtualized list renders parts `gap` for the rows that it does not render (see
 *  the HTML head's `ListBox`). */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(p: ListBoxProps<T>) {
    const listBox = useListBox(p, defaultRowHeight);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ListBox', p, listBox.field)}>
            <Paper variant="outlined" {...listBox.listProps} className="h-list" sx={listSx} onMouseDown={onMouseDown}>
                {listBox.hasNone && renderRow(-1)}
                {listBox.rows.slots.map(slot => 'row' in slot ? renderRow(slot.row)
                    : <div key={'gap ' + slot.gapBefore} className="h-gap" style={{ height: slot.height }}/>)}
                {!p.list.length && p.placeholder !== undefined
                    && <ListItemButton component="div" disabled dense className="h-placeholder">
                        {p.placeholder}
                    </ListItemButton>}
            </Paper>
        </m.FieldEditorFrame>
    );

    function onMouseDown(event: MouseEvent<HTMLDivElement>) {
        listBox.listProps.onMouseDown(event);
        if (!event.defaultPrevented && event.target instanceof Element && event.target.closest('.h-option')) {
            // ListItemButton takes mouse focus despite tabIndex=-1; the list owns the keyboard cursor.
            event.preventDefault();
            event.currentTarget.focus();
        }
    }

    function renderRow(index: number) {
        const { key, states, ...row } = listBox.getRowProps(index);
        return (
            <ListItemButton key={key} component="div" {...row} tabIndex={-1} dense disableRipple disableTouchRipple
                            selected={states.includes('selected')}
                            className={states.includes('cursor') ? 'h-option Mui-focusVisible' : 'h-option'}>
                {listBox.getRowLabel(index)}
            </ListItemButton>
        );
    }
});

/** A text box whose options are suggestions (see the HTML head's `ComboBox`): a themed `Input`
 *  with an arrow button (part `arrow`) that lists every option, in an `e.ListBox` in a `c.Popup`
 *  with the class `h-DropDown`. */
export const ComboBox = reactive(function ComboBox<T = string>(p: ComboBoxProps<T>) {
    const comboBox = useComboBox(p);
    const { ref, value, placeholder, readOnly: _, disabled: __, autoFocus: ___, ...input } = comboBox.inputProps;
    const arrow =
        <InputAdornment position="end">
            <IconButton size="small" edge="end" tabIndex={-1} aria-hidden="true" className="h-arrow"
                        {...comboBox.arrowProps}>
                <ArrowDropDownIcon/>
            </IconButton>
        </InputAdornment>;
    return (
        <m.FieldEditorFrame {...comboBox.frameProps}>
            <Input {...getInputProps('ComboBox', p, comboBox.field, arrow)} value={value}
                   placeholder={placeholder} inputRef={ref} inputProps={input} {...p.muiInput}/>
            <c.Popup {...comboBox.popupProps}>
                <e.ListBox<T> {...comboBox.listProps}/>
            </c.Popup>
        </m.FieldEditorFrame>
    );
});

const listSx = {
    maxHeight: '16em', overflowY: 'auto', outline: 'none',
    '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -1 },
};
