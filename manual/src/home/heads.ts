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
        package: 'hydra-html',
        install: 'npm i @loyc/hydra @loyc/hydra-html',
        startup: getStartup('htmlHead', 'hydra-html', webImport, `${webRoot}.render(<HydraForm/>);`),
    },
    mui: {
        target: 'Material UI',
        package: 'hydra-html-mui',
        install: 'npm i @loyc/hydra @loyc/hydra-html-mui @mui/material @emotion/react @emotion/styled',
        startup: getStartup('htmlMuiHead', 'hydra-html-mui', webImport, `${webRoot}.render(<HydraForm/>);`),
    },
    native: {
        target: 'React Native',
        package: 'hydra-native',
        install: 'npm i @loyc/hydra @loyc/hydra-native react-native-svg',
        startup: getStartup('nativeHead', 'hydra-native', `import { AppRegistry } from 'react-native';\n`,
                            `AppRegistry.registerComponent('MyApp', () => HydraForm);`),
        note: 'This page runs it through react-native-web.',
    },
    terminal: {
        target: 'Text terminal',
        package: 'hydra-tui',
        install: 'npm i @loyc/hydra @loyc/hydra-tui',
        startup: getStartup('tuiHead, renderTui', 'hydra-tui', '',
                            `await renderTui(<HydraForm/>, { input: process.stdin, output: process.stdout });`),
        note: 'It runs in Node.js, also over SSH. This page draws the same character cells without a terminal.',
    },
    '3d': {
        target: '3D stage',
        package: 'hydra-html-3d',
        install: 'npm i @loyc/hydra @loyc/hydra-html-3d',
        startup: getStartup('html3dHead, Stage3d', 'hydra-html-3d', webImport,
                            `${webRoot}.render(<Stage3d><HydraForm/></Stage3d>);`),
        note: 'An experiment: HTML widgets over a lit Three.js backdrop.',
    },
};

function getStartup(imports: string, packageName: string, rendererImport: string, render: string): string {
    return `import { initUi, simpleReactivityAdapter } from '@loyc/hydra/react';
import { ${imports} } from '@loyc/${packageName}';
${rendererImport}import { HydraForm } from './HydraForm';

initUi({ heads: ${imports.split(',')[0]}, reactivity: simpleReactivityAdapter });
${render}`;
}
