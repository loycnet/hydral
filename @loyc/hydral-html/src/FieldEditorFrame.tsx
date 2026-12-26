import { type FieldEditorFrameProps, m, reactive } from '@loyc/hydral/react';
import { type FieldLogic, isValueByLabel, type UntypedEditorProps } from '@loyc/hydral/impl';

import { fieldCss } from './css.js';
import { installCss, partClass, useWidgetStyle } from './styling.js';

/** The frame around an editor's control: the label, the adornments (`atStart`, `atEnd`) in a
 *  frame around the control, the tooltip, and the message. The root has the classes `h-Field`
 *  and `h-<editor type>`, and the state `label-<placement>` besides the editor's states.
 *  Parts: `label`, `control` (the frame and the InfoTip), `frame`, `value` (see `shownValue`; after
 *  the label or in the frame), `adornment`, `message`.
 *  With `labelPlacement="border"`, the label is in `control` too, before the frame, and editors
 *  whose frame has a border draw it through the label's middle (see defaults.ts). */
export const FieldEditorFrame = reactive(function FieldEditorFrame(p: FieldEditorFrameProps) {
    installCss(fieldCss);
    const placement = p.labelPlacement ?? 'left';
    const tooltipIsTitle = p.tooltipMode === 'title' && typeof p.tooltip === 'string';
    const root = useWidgetStyle(['Field', p.type], p, [...p.states ?? [], 'label-' + placement]);
    const value = p.shownValue !== undefined && <span className={partClass('value')}>{p.shownValue}</span>;
    const isValueAbove = isValueByLabel(p, placement);
    const label = p.label !== undefined && <>
        <label className={partClass('label')} id={p.controlId && p.controlId + '-label'} htmlFor={p.controlId}>
            {p.label}
        </label>
        {isValueAbove && value}
    </>;
    return (
        <div {...root} title={tooltipIsTitle ? String(p.tooltip) : root.title}>
            {placement !== 'border' && label}
            <div className={partClass('control')}>
                {placement === 'border' && label}
                <div className={partClass('frame')}>
                    {p.atStart !== undefined && <span className="h-adornment h-start">{p.atStart}</span>}
                    {p.children}
                    {!isValueAbove && value}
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

export { getFieldFrameProps } from '@loyc/hydral/impl';

/** Gets the attributes that every editor's control needs: its id, and its accessible name when
 *  the label is not shown. */
export function getControlAttributes(p: UntypedEditorProps, field: FieldLogic)
    : { id: string; 'aria-invalid'?: boolean; 'aria-label'?: string } {
    return {
        id: field.controlId,
        'aria-invalid': field.states.includes('invalid') || undefined,
        'aria-label': field.labelPlacement === 'none' ? field.labelText : undefined,
    };
}
