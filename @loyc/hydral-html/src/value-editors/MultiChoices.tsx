import { type CheckBoxGroupProps, m, reactive, type ToggleButtonsProps } from '@loyc/hydral/react';
import {
    getFlowAxis, getMultiChoice, getOptionKey, getRovingIndex, useEditorAction, useField,
} from '@loyc/hydral/impl';
import { useRef, useState, type KeyboardEvent } from 'react';

import { checkCss, segmentedCss } from '../css/defaultCss.js';
import { getFieldFrameProps } from '../panels/FieldEditorFrame.js';
import { isRtl } from '../basics/measuring.js';
import { installCss, partClass } from '../css/styling.js';
import { getGroupAttributes } from '../hooks/editorAttributes.js';
import { isFromButton } from './Choices.js';

/** Check boxes, one per option, each in a `<label>` with the class `h-option` and, if checked,
 *  the state `checked`. It looks like a RadioGroup. */
export const CheckBoxGroup = reactive(function CheckBoxGroup<T>(p: CheckBoxGroupProps<T>) {
    installCss(checkCss);
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getMultiChoice(p);
    const options = p.list.map((option, i) =>
        <label key={getOptionKey(p, i)} className={partClass('option')}
               data-state={choice.isChosen(i) ? 'checked' : undefined}>
            <input type="checkbox" className={partClass('input')} checked={choice.isChosen(i)}
                   disabled={!field.editable} autoFocus={p.autoFocus && i === 0}
                   onChange={() => editing.change(() => choice.toggle(i))}/>
            <span className={partClass('text')}>{choice.getLabel(option)}</span>
        </label>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('CheckBoxGroup', p, field)}>
            <div role="group" {...getGroupAttributes(p, field)} className={partClass('options')}
                 data-state={p.render && 'arranged'}>
                {p.render ? p.render({ options, isChosen: choice.isChosen }) : options}
            </div>
        </m.FieldEditorFrame>
    );
});

/** A row of joined push buttons (each with the class `h-option`), of which any number can be
 *  pressed. It looks like a SegmentedControl. Only one button is in the tab order; arrow keys move
 *  the focus between them, and Space or Enter presses or releases one. */
export const ToggleButtons = reactive(function ToggleButtons<T>(p: ToggleButtonsProps<T>) {
    installCss(segmentedCss);
    const editing = useEditorAction(p);
    const field = useField(p, editing.error);
    const choice = getMultiChoice(p);
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);
    const [focusedIndex, setFocusedIndex] = useState(0);
    const focusable = Math.min(focusedIndex, p.list.length - 1);
    const options = p.list.map((option, i) =>
        <button key={getOptionKey(p, i)} type="button" ref={b => { buttons.current[i] = b; }}
                className={partClass('option')} aria-pressed={choice.isChosen(i)}
                data-state={choice.isChosen(i) ? 'checked' : undefined}
                tabIndex={i === focusable ? 0 : -1} disabled={!field.editable}
                autoFocus={p.autoFocus && i === focusable} onFocus={() => setFocusedIndex(i)}
                onClick={() => editing.change(() => choice.toggle(i))}>
            {choice.getLabel(option)}
        </button>);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('ToggleButtons', p, field)}>
            <div role="group" {...getGroupAttributes(p, field)} className={partClass('options')}
                 data-state={p.render && 'arranged'} onKeyDown={onKeyDown}>
                {p.render ? p.render({ options, isChosen: choice.isChosen }) : options}
            </div>
        </m.FieldEditorFrame>
    );

    function onKeyDown(e: KeyboardEvent) {
        const target = getWrappingRowIndex(e, focusable, p.list.length);
        if (target !== undefined && isFromButton(e, buttons.current)) {
            e.preventDefault();
            buttons.current[target]?.focus();
        }
    }
});

/** Finds the index that a key moves the focus to among `count` items in a row that may wrap onto
 *  more lines, where arrow keys of both axes move it (see `getRovingIndex`). */
export function getWrappingRowIndex(e: KeyboardEvent, index: number, count: number): number | undefined {
    return getRovingIndex(e.key, index, count, getFlowAxis(false, isRtl(e.currentTarget)))
        ?? getRovingIndex(e.key, index, count, 'vertical');
}
