import { type Editors, type ListBoxProps, m, reactive } from '@loyc/hydral/react';

import { listBoxCss } from '../css/defaultCss.js';
import { getFieldFrameProps } from '../panels/FieldEditorFrame.js';
import { installCss, partClass } from '../css/styling.js';
import { useListBox } from '../hooks/useListBox.js';

/** The height assumed for rows that a virtualized list has not measured yet. */
const defaultRowHeight = 24;

/** A list of options to choose one or several of. Its part `list` (the
 *  element with the role `listbox`, which scrolls) contains parts `option`, with the states
 *  `selected` and `cursor` (the row of the keyboard cursor), and parts `gap`, which stand in for
 *  the rows of a virtualized list that are not rendered. The list has the focus, not its rows;
 *  `aria-activedescendant` names the row of the cursor, whose id is
 *  `getListOptionId(listId, index)`. */
export const ListBox: Editors['ListBox'] = reactive(function ListBox<T>(p: ListBoxProps<T>) {
    installCss(listBoxCss);
    const listBox = useListBox(p, defaultRowHeight);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ListBox', p, listBox.field)}>
            <div {...listBox.listProps} className={partClass('list')}>
                {listBox.hasNone && renderRow(-1)}
                {listBox.rows.slots.map(slot => 'row' in slot ? renderRow(slot.row)
                    : <div key={'gap ' + slot.gapBefore} className={partClass('gap')}
                           style={{ height: slot.height }}/>)}
                {!p.list.length && p.placeholder !== undefined
                    && <div className={partClass('placeholder')}>{p.placeholder}</div>}
            </div>
        </m.FieldEditorFrame>
    );

    function renderRow(index: number) {
        const { key, states, ...row } = listBox.getRowProps(index);
        return (
            <div key={key} {...row} className={partClass('option')} data-state={states.join(' ') || undefined}>
                {listBox.getRowLabel(index)}
            </div>
        );
    }
});
