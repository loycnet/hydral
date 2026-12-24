import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { c, e, initUi, MessageBoxProvider, type Head } from '@loyc/hydral/react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { Root } from 'react-dom/client';

import { DemoPage } from '../src/DemoPage.js';
import { held } from './webModel.js';

/** How the web demo shows one head. */
export interface Mode {
    head: Head;
    /** Surrounds the page with what apps with this head have at their root, such as a theme. */
    Frame(p: { children: ReactNode }): ReactNode;
    /** Settings of this head, shown under the title. */
    settings?: ReactNode;
}

// Each head loads when the user first chooses it
const modes = {
    HTML: async () => (await import('./htmlMode.js')).htmlMode,
    MUI: async () => (await import('./muiMode.js')).muiMode,
    '3D': async () => (await import('./3dMode.js')).stage3dMode,
};
type ModeName = keyof typeof modes;
let latestChoice: ModeName;

/** Installs a head and renders the demo with it. All the state is in `demo` (demoModel.ts) and
 *  webModel.ts, so it stays the same when the user chooses another head. */
export async function showMode(root: Root, name: ModeName): Promise<void> {
    latestChoice = name;
    const { head, Frame, settings }: Mode = await modes[name]();
    if (latestChoice !== name)
        return; // The user chose another head while this one loaded
    const mode = { get: () => name, set: (newName: ModeName) => void showMode(root, newName) };
    initUi({ heads: head, reactivity: mobxReactivityAdapter });
    // At once, before the old head's components can render widgets of the new one
    flushSync(() => root.render(
        <Frame key={name}>
            <MessageBoxProvider>
                <c.Div style={{ width: '100%', maxWidth: 900, margin: '0 auto', padding: '16px 24px 48px' }}>
                    <DemoPage besideTitle={<>
                        <e.SegmentedControl label="Head" labelPlacement="none" value={mode}
                                            list={Object.keys(modes) as ModeName[]}/>
                        <e.Switch label="Dark" labelPlacement="top" labelAfter value={held.isDark}/>
                        {settings}
                    </>}/>
                </c.Div>
            </MessageBoxProvider>
        </Frame>));
}
