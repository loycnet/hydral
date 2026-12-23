import { getHtmlHeadColors, htmlMuiHead } from '@loyc/hydral-html-mui';
import { createTheme, ThemeProvider, type ThemeOptions } from '@mui/material/styles';
import type { CSSProperties } from 'react';

import { setUpHead } from './demoHost.js';

const filled = {
    // Filled text fields, 36px tall
    components: {
        MuiTextField: { defaultProps: { variant: 'filled' } },
        MuiFilledInput: { styleOverrides: {
            root: { height: 36, '&.MuiInputBase-hiddenLabel .MuiFilledInput-input': { padding: '7px 12px' } }, input: { '&&': { paddingTop: 14, paddingBottom: 1 } },
        } },
        MuiInputLabel: { styleOverrides: {
            filled: { '&&.MuiInputLabel-shrink': { transform: 'translate(12px, 1px) scale(0.7)' } },
        } },
        MuiToggleButton: { styleOverrides: { root: { padding: '5px 10px' } } },
    },
} as const satisfies ThemeOptions;
const themes = [undefined, filled].map(options =>
    ({ light: createTheme(options), dark: createTheme({ ...options, palette: { mode: 'dark', ...options && { primary: { main: '#ce93d8' } } } }) }));

export const mountDemo = setUpHead(htmlMuiHead, (example, { isDark, size }) => {
    // Examples have MUI's outlined text fields, and whole apps its filled ones, for variety
    const theme = themes[size ? 1 : 0][isDark ? 'dark' : 'light'];
    return (
        <ThemeProvider theme={theme}>
            {/* Not `HtmlHeadColors`, which would also color the page's examples in other heads */}
            <div style={{ colorScheme: theme.palette.mode, ...getHtmlHeadColors(theme) } as CSSProperties}>{example}</div>
        </ThemeProvider>
    );
}, {
    '@loyc/hydral-html-mui': () => import('@loyc/hydral-html-mui'),
    '@mui/material': () => import('@mui/material'),
});
