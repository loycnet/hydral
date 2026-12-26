import {
    type ButtonBarProps, type ButtonProps, m, reactive, reactiveWithRef, TooltipModeContext,
} from '@loyc/hydral/react';
import { mergeProps } from '@loyc/hydral/impl';
import { unfocusable, type ButtonPropsWithRef } from '@loyc/hydral-html';
import MuiButton, { type ButtonProps as MuiButtonProps } from '@mui/material/Button';
import ButtonGroup from '@mui/material/ButtonGroup';
import { alpha, useTheme, type Theme } from '@mui/material/styles';
import { useContext, type Ref } from 'react';

import { useMuiStyle } from '../css/styling.js';

/** A MUI `Button`: contained if `primary`, otherwise outlined, in its `color` set. Color sets are
 *  the palette colors of the MUI theme, including any the theme adds; `default` and unknown sets
 *  are `inherit`. Its tooltip is an InfoTip after the button, or its `title`. */
export const Button = reactiveWithRef(function Button(p: ButtonPropsWithRef) {
    const theme = useTheme();
    const tooltipModeContext = useContext(TooltipModeContext);
    const tooltipMode = p.tooltipMode ?? tooltipModeContext;
    const states = [...p.primary ? ['primary'] : [], ...p.disabled ? ['disabled'] : []];
    const root = useMuiStyle('Button', p, states);
    const tooltipIsTitle = tooltipMode === 'title' && typeof p.tooltip === 'string';
    const color = getButtonColor(theme, p);
    const button =
        // React only stores the element in its ref, which may be a ref to a supertype (Measurable)
        <MuiButton {...mergeProps(p.htmlButton, root, p.focusable === false ? unfocusable : undefined)}
                   ref={(p.forwardedRef ?? p.htmlButton?.ref) as Ref<HTMLButtonElement>}
                   variant={p.primary ? 'contained' : 'outlined'} size="small"
                   color={color} sx={color === 'inherit' && !p.primary ? neutralOutlineSx : undefined}
                   {...p.muiButton} id={p.id} disabled={p.disabled}
                   autoFocus={p.autoFocus} title={tooltipIsTitle ? String(p.tooltip) : p.htmlButton?.title}>
            {p.children}
        </MuiButton>;
    return p.tooltip === undefined || tooltipIsTitle ? button : <>{button}<m.InfoTip>{p.tooltip}</m.InfoTip></>;
});

/** A MUI `ButtonGroup` (role `group`), a row (or, if `vertical`, a column) of joined buttons. */
export const ButtonBar = reactive(function ButtonBar(p: ButtonBarProps) {
    const root = useMuiStyle('ButtonBar', p, p.vertical ? ['vertical'] : undefined);
    const { color: _, ...div } = mergeProps(p.htmlDiv, root);
    return (
        <ButtonGroup size="small" orientation={p.vertical ? 'vertical' : 'horizontal'} {...div} id={p.id}>
            {p.children}
        </ButtonGroup>
    );
});

/** An outlined button of the default set gets an outline as faint as an input's, rather than
 *  MUI's outline of `inherit` buttons, which has the text's color. */
const neutralOutlineSx = (theme: Theme) => ({ borderColor: alpha(theme.palette.text.primary, 0.23) });

/** Gets the MUI color of a button: its color set if the theme's palette has it, else `inherit`. */
function getButtonColor(theme: Theme, p: ButtonProps): MuiButtonProps['color'] {
    const name = p.color ?? (p.primary ? 'primary' : 'default');
    const color: unknown = Reflect.get(theme.palette, name);
    const isPaletteColor = name !== 'default' && typeof color === 'object' && color !== null && 'main' in color;
    // MUI types its colors as a union that a theme augments; a theme's own colors are checked above
    return isPaletteColor ? name as MuiButtonProps['color'] : 'inherit';
}
