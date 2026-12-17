import {
    m, reactive, type FieldFrameProps, type FieldState, type FullFieldFrameProps, type UntypedEditorProps,
} from '@holders/core/react';

import { partClass, useWidgetStyle } from './styling.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root has the classes `h-Field`
 *  and `h-<editor type>`, and the state `label-<placement>` besides the editor's states.
 *  Parts: `label`, `control` (the frame and the InfoTip), `frame`, `adornment`, `message`. */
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
                <div className={partClass('frame')}>
                    {placement === 'border' && label}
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

/** Gets the props of `m.Field` for an editor of the given type. */
export function getFieldFrameProps(type: string, p: UntypedEditorProps, field: FieldState)
    : Omit<FieldFrameProps, 'children'> {
    return {
        type, className: p.className, style: p.style, label: p.label, tooltip: p.tooltip, atStart: p.atStart,
        atEnd: p.atEnd, labelPlacement: field.labelPlacement, tooltipMode: field.tooltipMode,
        message: field.message, states: field.states, controlId: field.controlId,
    };
}

/** Gets the attributes that every editor's control needs: its id, and its accessible name when
 *  the label is not shown. */
export function getControlAttributes(p: UntypedEditorProps, field: FieldState)
    : { id: string; 'aria-invalid'?: boolean; 'aria-label'?: string } {
    return {
        id: field.controlId,
        'aria-invalid': field.states.includes('invalid') || undefined,
        'aria-label': field.labelPlacement === 'none' && typeof p.label === 'string' ? p.label : undefined,
    };
}
