import {
    type CheckBoxProps, type FieldEditorFrameProps, LabelPlacementContext, m, reactive, reactiveWithRef,
    type SliderPieces, type SliderProps, type SwitchProps, type TextBoxProps,
} from '@loyc/hydral/react';
import { useField, useTextEditing } from '@loyc/hydral/impl';
import {
    Button as HtmlButton, type ButtonPropsWithRef, CheckBox as HtmlCheckBox, FieldEditorFrame as HtmlFieldEditorFrame,
    getControlAttributes, getFieldFrameProps, getTextEvents, installCss, joinClasses, partClass, renderUnit,
    Slider as HtmlSlider, Switch as HtmlSwitch, TextBox as HtmlTextBox,
} from '@loyc/hydral-html';
import { type CSSProperties, useContext } from 'react';

import { sliderThumbCss } from './sheet.js';

// 1. Widgets that need only a style sheet (sheet.ts), and other defaults for some props

/** The frame around every editor. Unless told otherwise, it puts the label inside the block. */
export function FieldEditorFrame(p: FieldEditorFrameProps) {
    // These draw a block of their own, with the label in it
    const isBlock = p.type === 'CheckBox' || p.type === 'Switch';
    return <HtmlFieldEditorFrame {...p} className={joinClasses('blocks', p.className)}
                                 labelPlacement={isBlock ? 'none' : p.labelPlacement ?? 'border'}/>;
}

// In React 18, a component gets a `ref` only through `reactiveWithRef`
export const Button = reactiveWithRef(function Button(p: ButtonPropsWithRef) {
    return <HtmlButton {...p} ref={p.forwardedRef} className={joinClasses('blocks', p.className)}/>;
});

/** A button that stays down while it is checked. */
export function CheckBox(p: CheckBoxProps) {
    return <HtmlCheckBox {...p} labelAfter/>;
}

export function Switch(p: SwitchProps) {
    return <HtmlSwitch {...p} labelAfter/>;
}

// 2. A widget that arranges the pieces of another with `render`

/** A block that is filled up to the value. Its text is on the side that has more room. */
export function Slider<T extends number | undefined = number>(p: SliderProps<T>) {
    const context = useContext(LabelPlacementContext), placement = p.labelPlacement ?? context ?? 'border';
    const isLabelInside = placement === 'border' && !p.render; // else the frame shows it
    installCss(sliderThumbCss);
    return <HtmlSlider {...p} labelPlacement={isLabelInside ? 'none' : placement} render={p.render ?? renderBlock}/>;

    function renderBlock({ input, value, fraction = 0 }: SliderPieces) {
        return (
            <div className={fraction > 0.5 ? 'blocks-slider filled' : 'blocks-slider'}
                 style={{ '--filled': `${fraction * 100}%` } as CSSProperties}>
                {input /* covers the block, but is invisible */}
                <div className="blocks-slider-text">
                    {isLabelInside && <span className="blocks-slider-label" aria-hidden>{p.label}</span>}
                    {value}
                </div>
            </div>
        );
    }
}

// 3. A widget made from hooks

/** A text box whose text wraps, in a block that grows with it. */
export function TextBox<T = string>(p: TextBoxProps<T>) {
    // Only an <input> can hide a password, or take attributes that are meant for one
    return p.isPassword || p.htmlInput || p.controlAria ? <HtmlTextBox {...p}/> : <WrappingTextBox {...p}/>;
}

const WrappingTextBox = reactive(function WrappingTextBox<T>(p: TextBoxProps<T>) {
    const editing = useTextEditing(p);
    const field = useField(p, editing.error);
    const events = getTextEvents<HTMLTextAreaElement>(editing, undefined);
    return (
        <m.FieldEditorFrame {...getFieldFrameProps('TextBox', p, field)}>
            <textarea {...getControlAttributes(p, field)} {...events} rows={1} className={partClass('input')}
                      value={editing.text} placeholder={p.placeholder} readOnly={field.readOnly}
                      disabled={field.disabled} autoFocus={p.autoFocus}
                      // It wraps, but its text is still one line
                      onChange={e => editing.onTextChange(e.target.value.replace(/\r?\n/g, ' '))}
                      onKeyDown={e => {
                          events.onKeyDown(e);
                          if (e.key === 'Enter' && !e.defaultPrevented && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              e.currentTarget.form?.requestSubmit(); // as in an <input>
                          }
                      }}/>
            {renderUnit(p.unit)}
        </m.FieldEditorFrame>
    );
});
