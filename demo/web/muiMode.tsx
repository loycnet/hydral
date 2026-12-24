import { reactive } from '@loyc/hydral/react';
import { HtmlHeadColors, htmlMuiHead } from '@loyc/hydral-html-mui';
import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';

import type { Mode } from './modes.js';
import { web } from './webModel.js';

const lightTheme = createTheme(), darkTheme = createTheme({ palette: { mode: 'dark' } });

export const muiMode: Mode = {
    head: htmlMuiHead,
    Frame: reactive(function MuiFrame({ children }) {
        return (
            <ThemeProvider theme={web.isDark ? darkTheme : lightTheme}>
                <CssBaseline/>
                <HtmlHeadColors/>
                {children}
            </ThemeProvider>
        );
    }),
};
