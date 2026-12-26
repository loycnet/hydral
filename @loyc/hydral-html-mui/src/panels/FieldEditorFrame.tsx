import { type FieldEditorFrameProps, type LabelPlacement, m, reactive } from '@loyc/hydral/react';
import { type FieldLogic, isValueByLabel, type UntypedEditorProps } from '@loyc/hydral/impl';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import type { SxProps, Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

import { useInputVariant } from '../css/useInputVariant.js';
import { useMuiStyle } from '../css/styling.js';

/** Editors whose control uses `Input`, which draws the frame (and, in the outlined variant,
 *  the notch that a label on the border floats in) and holds the adornments. */
const textEditorTypes = new Set(['TextBox', 'TextArea', 'NumberBox', 'Select', 'ComboBox']);

/** The frame around an editor's control: a MUI `FormControl` (the root, with the classes
 *  `h-MuiField` and `h-Mui<editor type>`, and the state `label-<placement>` besides the editor's
 *  states) holding the label, a row (part `control`) of the control and the InfoTip, and the
 *  message (part `message`, a `FormHelperText`). The default placement is `border`: the control of
 *  a text editor uses `Input` with a floating `InputLabel`, following the theme's TextField variant
 *  (see `useInputVariant`). Other editors' labels go above them, as in MUI's forms. Other labels
 *  are `FormLabel`s: in a
 *  column on the left (`--h-label-width` wide, 9em by default), on top, or hidden. The adornments of
 *  text editors are in their input; others' surround the control. A `shownValue` goes in a part
 *  `value`, at the end of the label's line or after the control. */
export const FieldEditorFrame = reactive(function FieldEditorFrame(p: FieldEditorFrameProps) {
    const placement = getLabelPlacement(p);
    const isTextEditor = textEditorTypes.has(p.type);
    const states = p.states ?? [];
    const root = useMuiStyle(['Field', p.type], p, [...states, 'label-' + placement]);
    const tooltipIsTitle = p.tooltipMode === 'title' && typeof p.tooltip === 'string';
    const labelProps = { htmlFor: p.controlId, id: p.controlId && p.controlId + '-label', className: 'h-label' };
    const value = p.shownValue !== undefined
        && <Typography component="span" variant="body2" className="h-value" sx={valueSx}>{p.shownValue}</Typography>;
    const hasFloatingLabel = isTextEditor && placement === 'border';
    const isValueAbove = !hasFloatingLabel && isValueByLabel(p, placement);
    const formLabel = <FormLabel {...labelProps} sx={labelSx[placement]}>{p.label}</FormLabel>;
    const isWarning = p.message !== undefined && p.message.severity !== 'Error';
    return (
        <FormControl {...root} title={tooltipIsTitle ? String(p.tooltip) : undefined} size="small"
                     variant={useInputVariant()} hiddenLabel={p.label === undefined || placement !== 'border'}
                     error={states.includes('invalid')} disabled={states.includes('disabled')}
                     sx={[buttonSx, placement === 'left' ? labelLeftSx : notchSx]}>
            {p.label !== undefined && (hasFloatingLabel
                ? <InputLabel {...labelProps} shrink={isLabelShrunk(p.type, p) || undefined}>{p.label}</InputLabel>
                : isValueAbove ? <Box sx={labelLineSx}>{formLabel}{value}</Box> : formLabel)}
            <Box className="h-control" sx={controlSx}>
                {!isTextEditor && renderAdornment(p.atStart)}
                {p.children}
                {!isValueAbove && value}
                {!isTextEditor && renderAdornment(p.atEnd)}
                {p.tooltip !== undefined && !tooltipIsTitle && <m.InfoTip>{p.tooltip}</m.InfoTip>}
            </Box>
            {p.message &&
                <FormHelperText className="h-message" role={p.message.severity === 'Error' ? 'alert' : undefined}
                                title={p.message.shortMessage ? p.message.message : undefined}
                                sx={isWarning ? { color: 'warning.main' } : undefined}>
                    {p.message.shortMessage || p.message.message}
                </FormHelperText>}
        </FormControl>
    );
});

/** Gets where an editor's label goes: `labelPlacement` from its props or `LabelPlacementContext`, or
 *  else this head's default, `border`. */
export function getLabelPlacement(p: { labelPlacement?: LabelPlacement }): LabelPlacement {
    return p.labelPlacement ?? 'border';
}

/** Gets props for the `Input` of a text editor (see `Field`) of the given type: the class
 *  `h-frame` (which drop-down lists hang from), its label (for the notch in its outline, when the
 *  label is on the border), its adornments (`atStart`; then `end` and `atEnd`) and states. The
 *  editor adds the attributes of its control (`getControlAttributes`) to its `inputProps`. */
export function getInputProps(type: string, p: UntypedEditorProps, field: FieldLogic, end?: ReactNode) {
    const hasNotch = getLabelPlacement(field) === 'border' && p.label !== undefined;
    return {
        className: 'h-frame',
        // The notch is as wide as the label's text, which CSS draws (invisibly), so that the text is
        // not on the page twice, e.g. for searches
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
function isLabelShrunk(type: string, p: { atStart?: ReactNode }): boolean {
    return type === 'Select' || p.atStart !== undefined;
}

function renderAdornment(content: ReactNode) {
    return content !== undefined && <Box component="span" className="h-adornment" sx={adornmentSx}>{content}</Box>;
}

/** Makes a button in a field, such as a password box's (see `usePasswordReveal`), look like a MUI
 *  `IconButton`. */
const buttonSx = {
    '& .h-MuiButton.reveal': { minWidth: 0, p: 0.5, mr: -0.5, border: 0, borderRadius: '50%', color: 'action.active' },
    // See `getClearing`
    '& .h-MuiButton.clear': { font: 'inherit', lineHeight: 1, '&:disabled': { visibility: 'hidden' } },
};
const notchSx = {
    '& .h-notch::after': { content: 'attr(data-label)' },
    // As MUI does for a label right before its input, which `control` is between here: the label
    // covers the placeholder until it floats
    '& > label[data-shrink=false] ~ .h-control .MuiInputBase-input::placeholder': { opacity: '0 !important' },
};
const labelLeftSx = {
    display: 'grid', gridTemplateColumns: 'var(--h-label-width, 9em) minmax(0, 1fr)', alignItems: 'center',
    columnGap: 1, '& > .h-control, & > .h-message': { gridColumn: 2 },
};
const labelSx: Record<LabelPlacement, SxProps<Theme>> = {
    left: {},
    top: { mb: 0.5 },
    border: { mb: 0.5 },
    none: {
        position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)',
        whiteSpace: 'nowrap',
    },
};
const labelLineSx: SxProps<Theme> = {
    display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 1,
};
const valueSx: SxProps<Theme> = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0, minWidth: '3em',
    color: 'text.secondary', fontVariantNumeric: 'tabular-nums',
};
const controlSx: SxProps<Theme> = {
    display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0,
    // An editor in another one's frame, such as a unit picker
    '.h-adornment & .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
    '& > .MuiInputBase-root, & > .MuiSlider-root, & > .h-list': { flex: '1 1 auto', minWidth: 0 },
};
const adornmentSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', color: 'text.secondary', px: 0.5 };
