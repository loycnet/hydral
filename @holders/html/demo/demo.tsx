import { createRoot } from 'react-dom/client';

// *** When using the npm packages, import '@holders/html' instead of '../src/index.js' ***
import { mobxReactivityAdapter } from '@holders/core/mobx';
import { initUi, MessageBoxProvider } from '@holders/core/react';
import { htmlHead } from '../src/index.js';
import { DemoPage } from './DemoPage.js';

// The model is a MobX observable, so widgets and the model display update when it changes
initUi({ heads: htmlHead, reactivity: mobxReactivityAdapter });

createRoot(document.getElementById('app')!)
    .render(<MessageBoxProvider><DemoPage initialPlacement="left"/></MessageBoxProvider>);
