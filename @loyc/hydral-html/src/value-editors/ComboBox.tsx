import { c, type ComboBoxProps, e, m, reactive } from '@loyc/hydral/react';

import { comboBoxCss, dropDownCss, framedEditorCss } from '../css/defaultCss.js';
import { installCss, partClass } from '../css/styling.js';
import { useComboBox } from '../hooks/useComboBox.js';

/** A text box whose options are suggestions. Typing stores the text as a TextBox does, and lists
 *  the options that match the text, best first, in an `e.ListBox` in a `c.Popup` with the class
 *  `h-DropDown`; ArrowDown (or the arrow button, part `arrow`) lists every option. While the list
 *  is open, ArrowDown and ArrowUp move through it, Enter or a click stores a suggestion, and Escape
 *  closes the list (and then, as in a TextBox, reverts unsaved text). The focus stays in the text
 *  box, whose `aria-activedescendant` names the suggestion of the cursor. */
export const ComboBox = reactive(function ComboBox<T = string>(p: ComboBoxProps<T>) {
    installCss(framedEditorCss, comboBoxCss, dropDownCss);
    const comboBox = useComboBox(p);
    return (
        <m.FieldEditorFrame {...comboBox.frameProps}>
            <input type="text" {...comboBox.inputProps} className={partClass('input')}/>
            <button type="button" tabIndex={-1} aria-hidden="true" className={partClass('arrow')}
                    {...comboBox.arrowProps}>▾</button>
            <c.Popup {...comboBox.popupProps}>
                <e.ListBox<T> {...comboBox.listProps}/>
            </c.Popup>
        </m.FieldEditorFrame>
    );
});
