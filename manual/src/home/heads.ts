import type { HeadName } from '../heads';

/** What the homepage says about a head. */
export interface HeadInfo {
    /** What the head renders to. */
    target: string;
    /** The name of its package after `@loyc/`. */
    package: string;
    install: string;
    /** How an app starts with this head. */
    startup: string;
    note?: string;
}

const webImport = `import { createRoot } from 'react-dom/client';\n`;
const webRoot = `createRoot(document.getElementById('root')!)`;

export const headInfo: Record<HeadName, HeadInfo> = {
    html: {
        target: 'Plain HTML',
        package: 'hydral-html',
        install: 'npm i @loyc/hydral @loyc/hydral-html',
        startup: getStartup('htmlHead', 'hydral-html', webImport, `${webRoot}.render(<HydraForm/>);`),
    },
    mui: {
        target: 'Material UI',
        package: 'hydral-html-mui',
        install: 'npm i @loyc/hydral @loyc/hydral-html-mui @mui/material @emotion/react @emotion/styled',
        startup: getStartup('htmlMuiHead', 'hydral-html-mui', webImport, `${webRoot}.render(<HydraForm/>);`),
    },
    native: {
        target: 'React Native',
        package: 'hydral-native',
        install: 'npm i @loyc/hydral @loyc/hydral-native react-native-svg',
        startup: getStartup('nativeHead', 'hydral-native', `import { AppRegistry } from 'react-native';\n`,
                            `AppRegistry.registerComponent('MyApp', () => HydraForm);`),
        note: 'This page runs it through react-native-web.',
    },
    terminal: {
        target: 'Text terminal',
        package: 'hydral-tui',
        install: 'npm i @loyc/hydral @loyc/hydral-tui',
        startup: getStartup('tuiHead, renderTui', 'hydral-tui', '',
                            `await renderTui(<HydraForm/>, { input: process.stdin, output: process.stdout });`),
        note: 'It runs in Node.js, also over SSH. This page draws the same character cells without a terminal.',
    },
    '3d': {
        target: '3D stage',
        package: 'hydral-html-3d',
        install: 'npm i @loyc/hydral @loyc/hydral-html-3d',
        startup: getStartup('html3dHead, Stage3d', 'hydral-html-3d', webImport,
                            `${webRoot}.render(<Stage3d><HydraForm/></Stage3d>);`),
        note: 'An experiment: HTML widgets over a lit Three.js backdrop.',
    },
};

function getStartup(imports: string, packageName: string, rendererImport: string, render: string): string {
    return `import { initUi, simpleReactivityAdapter } from '@loyc/hydral/react';
import { ${imports} } from '@loyc/${packageName}';
${rendererImport}import { HydraForm } from './HydraForm';

initUi({ heads: ${imports.split(',')[0]}, reactivity: simpleReactivityAdapter });
${render}`;
}
