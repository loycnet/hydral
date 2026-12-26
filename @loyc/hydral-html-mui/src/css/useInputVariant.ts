import { useTheme } from '@mui/material/styles';

/** Gets the variant of text editors: the one that the MUI theme gives to `TextField`s (its
 *  `components.MuiTextField.defaultProps.variant`), or else `outlined`. */
export function useInputVariant(): 'outlined' | 'filled' | 'standard' {
    return useTheme().components?.MuiTextField?.defaultProps?.variant ?? 'outlined';
}

