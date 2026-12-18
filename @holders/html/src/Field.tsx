import { m, reactive, type FieldState, type FullFieldFrameProps, type UntypedEditorProps } from '@holders/core/react';

import { partClass, useWidgetStyle } from './styling.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root has the classes `h-Field`
 *  and `h-<editor type>`, and the state `label-<placement>` besides the editor's states.
 *  Parts: `label`, `control` (the frame and the InfoTip), `frame`, `adornment`, `message`.
 *  With `labelPlacement="border"`, `control` also holds `notch`, above the frame: the label
 *  between `edgeStart` and `edgeEnd`, whose `edge`s can draw the top of the frame's border on
 *  either side of the label, through its middle. */
export const Field = reactive(function Field(p: FullFieldFrameProps) {
    const placement = p.labelPlacement ?? 'left';
    const tooltipIsTitle = p.tooltipMode === 'title' && typeof p.tooltip === 'string';
    const root = useWidgetStyle(['Field', p.type], p, [...p.states ?? [], 'label-' + placement]);
    const label = p.label !== undefined
        && <label className={partClass('label')} id={p.controlId && p.controlId + '-label'} htmlFor={p.controlId}>
            {p.label}
        </label>;
    return (
        <div {...root} title={tooltipIsTitle ? String(p.tooltip) : undefined}>
            {placement !== 'border' && label}
            <div className={partClass('control')}>
                {placement === 'border' &&
                    <div className={partClass('notch')}>
                        <div className={partClass('edgeStart')}><div className={partClass('edge')}/></div>
                        {label}
                        <div className={partClass('edgeEnd')}><div className={partClass('edge')}/></div>
                    </div>}
                <div className={partClass('frame')}>
                    {p.atStart !== undefined && <span className="h-adornment h-start">{p.atStart}</span>}
                    {p.children}
                    {p.atEnd !== undefined && <span className="h-adornment h-end">{p.atEnd}</span>}
                </div>
                {p.tooltip !== undefined && !tooltipIsTitle && <m.InfoTip>{p.tooltip}</m.InfoTip>}
            </div>
            {p.message &&
                <div className={partClass('message')} role={p.message.severity === 'Error' ? 'alert' : undefined}
                     title={p.message.shortMessage ? p.message.message : undefined}>
                    {p.message.shortMessage || p.message.message}
                </div>}
        </div>
    );
});

export { getFieldFrameProps } from '@holders/core/react';

/** Gets the attributes that every editor's control needs: its id, and its accessible name when
 *  the label is not shown. */
export function getControlAttributes(p: UntypedEditorProps, field: FieldState)
    : { id: string; 'aria-invalid'?: boolean; 'aria-label'?: string } {
    return {
        id: field.controlId,
        'aria-invalid': field.states.includes('invalid') || undefined,
        'aria-label': field.labelPlacement === 'none' ? field.labelText : undefined,
    };
}
