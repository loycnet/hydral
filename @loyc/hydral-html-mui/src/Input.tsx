import FilledInput from '@mui/material/FilledInput';
import MuiInput from '@mui/material/Input';
import OutlinedInput, { type OutlinedInputProps } from '@mui/material/OutlinedInput';
import { useTheme } from '@mui/material/styles';
import { forwardRef } from 'react';

/** Gets the variant of text editors: the one that the MUI theme gives to `TextField`s (its
 *  `components.MuiTextField.defaultProps.variant`), or else `outlined`. */
export function useInputVariant(): 'outlined' | 'filled' | 'standard' {
    return useTheme().components?.MuiTextField?.defaultProps?.variant ?? 'outlined';
}

/** Renders a text editor's control using the MUI theme's TextField variant. */
export const Input = forwardRef<unknown, OutlinedInputProps>(function Input(p, ref) {
    const variant = useInputVariant();
    if (variant === 'outlined')
        return <OutlinedInput {...p} ref={ref}/>;
    const { label: _, notched, classes, ...rest } = p;
    const { notchedOutline: _outline, ...inputClasses } = classes ?? {};
    const Component = variant === 'filled' ? FilledInput : MuiInput;
    return <Component {...rest} classes={inputClasses} ref={ref}/>;
});
