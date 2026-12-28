import { reactive } from '@loyc/hydral/react';
import { HtmlHeadColors, htmlMuiHead } from '@loyc/hydral-html-mui';
import ScopedCssBaseline from '@mui/material/ScopedCssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';

import type { Mode } from './modes.js';
import { web } from './webModel.js';

const lightTheme = createTheme(), darkTheme = createTheme({ palette: { mode: 'dark' } });

export const muiMode: Mode = {
    head: htmlMuiHead,
    Frame: reactive(function MuiFrame({ children }) {
        return (
            <ThemeProvider theme={web.isDark ? darkTheme : lightTheme}>
                <HtmlHeadColors/>
                {/* Not `CssBaseline`, since the site's demo page has more on it than the demo */}
                <ScopedCssBaseline sx={{ minHeight: 'var(--demo-height, 100vh)' }}>{children}</ScopedCssBaseline>
            </ThemeProvider>
        );
    }),
};
