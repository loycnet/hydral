import type { FieldLogic, UntypedEditorProps } from '@loyc/hydral/impl';
import InputAdornment from '@mui/material/InputAdornment';
import type { ReactNode } from 'react';

import { getLabelPlacement } from '../basics/getLabelPlacement.js';

/** Gets props for the `Input` of a text editor (see `Field`) of the given type: the class
 *  `h-frame` (which drop-down lists hang from), its label (for the notch in its outline, when the
 *  label is on the border), its adornments (`atStart`; then `end` and `atEnd`) and states. The
 *  editor adds the attributes of its control (`getControlAttributes`) to its `inputProps`. */
export function getInputProps(type: string, p: UntypedEditorProps, field: FieldLogic, end?: ReactNode) {
    const hasNotch = getLabelPlacement(field) === 'border' && p.label !== undefined;
    return {
        className: 'h-frame',
        // CSS draws the label's text invisibly to size the notch without putting the text on the
        // page twice, e.g. for searches
        label: hasNotch ? <span className="h-notch" data-label={field.labelText ?? ''}/> : undefined,
        notched: hasNotch && isLabelShrunk(type, p) ? true : undefined,
        startAdornment: renderInputAdornment('start', p.atStart),
        endAdornment: end || p.atEnd !== undefined ? <>{end}{renderInputAdornment('end', p.atEnd)}</> : undefined,
        readOnly: field.readOnly,
        disabled: field.disabled,
        error: field.states.includes('invalid'),
        autoFocus: p.autoFocus,
    };
}

/** Renders an adornment, such as a unit, inside an `Input`; text is shown in the secondary
 *  text color. */
export function renderInputAdornment(position: 'start' | 'end', content: ReactNode) {
    return content !== undefined && content !== false && content !== null
        && <InputAdornment position={position} className="h-adornment">{content}</InputAdornment>;
}

/** Whether a label on the border always floats in the outline, rather than inside the empty box: a
 *  Select's, whose box shows its value or nothing, and a label beside a start adornment. */
export function isLabelShrunk(type: string, p: { atStart?: ReactNode }): boolean {
    return type === 'Select' || p.atStart !== undefined;
}
