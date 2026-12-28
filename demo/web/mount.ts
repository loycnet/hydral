import { runInAction } from 'mobx';
import { createRoot } from 'react-dom/client';

import { closeDemo, showMode } from './modes.js';
import { web } from './webModel.js';

// What the site's demo page (manual/src/pages/demo.tsx) uses of the web demo

/** Shows the demo in an element, in the head that the user chose last; returns a function that
 *  removes it. */
export function mountWebDemo(element: HTMLElement): () => void {
    const root = createRoot(element, { identifierPrefix: 'web-demo-' });
    void showMode(root);
    // React objects if a root unmounts while another root (the page's) renders
    return () => void setTimeout(() => closeDemo(root));
}

/** Chooses between dark and light colors, as the demo's switch "Dark" does. */
export function setDark(isDark: boolean): void {
    runInAction(() => web.isDark = isDark);
}
