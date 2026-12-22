import { getHtmlHeadColors, htmlMuiHead } from '@loyc/hydra-html-mui';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import type { CSSProperties } from 'react';

import { setUpHead } from './demoHost.js';

const light = createTheme(), dark = createTheme({ palette: { mode: 'dark' } });

export const mountDemo = setUpHead(htmlMuiHead, (example, isDark) => {
    const theme = isDark ? dark : light;
    return (
        <ThemeProvider theme={theme}>
            {/* Not `HtmlHeadColors`, which would also color the page's examples in other heads */}
            <div style={{ colorScheme: theme.palette.mode, ...getHtmlHeadColors(theme) } as CSSProperties}>{example}</div>
        </ThemeProvider>
    );
}, {
    '@loyc/hydra-html-mui': () => import('@loyc/hydra-html-mui'),
    '@mui/material': () => import('@mui/material'),
});
