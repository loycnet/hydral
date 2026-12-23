import { createRoot } from 'react-dom/client';

// *** When using the npm packages, import '@loyc/hydral-html' instead of '../src/index.js' ***
import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { initUi, MessageBoxProvider } from '@loyc/hydral/react';
import { htmlHead } from '../src/index.js';
import { DemoPage } from './DemoPage.js';

// The model is a MobX observable, so widgets and the model display update when it changes
initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });

createRoot(document.getElementById('app')!)
    .render(<MessageBoxProvider><DemoPage initialPlacement="left"/></MessageBoxProvider>);
