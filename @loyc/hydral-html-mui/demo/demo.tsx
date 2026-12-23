import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { c, e, initUi, MessageBoxProvider, reactive, useHeldState } from '@loyc/hydral/react';
import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { useMemo } from 'react';
import { createRoot } from 'react-dom/client';

import { DemoPage } from '../../hydral-html/demo/DemoPage.js';
// *** When using the npm packages, import '@loyc/hydral-html-mui' instead of '../src/index.js' ***
import { HtmlHeadColors, htmlMuiHead } from '../src/index.js';

// The same page as the HTML head's demo, rendered by the MUI head
initUi({ heads: htmlMuiHead, reactivity: mobxReactivityAdapter });

const Demo = reactive(function Demo() {
    const mode = useHeldState<'light' | 'dark'>('light');
    const theme = useMemo(() => createTheme({ palette: { mode: mode.get() } }), [mode.get()]);
    return (
        <ThemeProvider theme={theme}>
            <CssBaseline/>
            <HtmlHeadColors/>
            <MessageBoxProvider>
                <div className="main">
                    <c.FlexRow style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                        <Typography variant="h5" component="h1" sx={{ my: 2 }}>Hydral MUI Demo</Typography>
                        <e.SegmentedControl label="Theme" labelPlacement="none" value={mode}
                                            options={['light', 'dark'] as const}/>
                    </c.FlexRow>
                    <DemoPage initialPlacement="border"/>
                </div>
            </MessageBoxProvider>
        </ThemeProvider>
    );
});

createRoot(document.getElementById('app')!).render(<Demo/>);
