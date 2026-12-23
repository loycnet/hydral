import type { StyleSheet } from '@loyc/hydral/css';
import { installTheme } from '@loyc/hydral-html';

/** Phase 1 unlighted CSS additions for `@loyc/hydral-html-3d`: keeps 3D-backed containers transparent
 *  so Layer 1's lit WebGL surfaces shine through while preserving normal HTML widget chrome. */
export const html3dDefaultSheet: StyleSheet = {
    'SplitPane:overlapping > pane.h-3d-surface': {
        backgroundColor: 'transparent',
    },
    'SplitPane:overlapping > pane:not(:covered)': {
        boxShadow: '0 0 18px rgb(0 0 0 / 0.35)',
    },
    'Scroller.h-3d-surface': {
        backgroundColor: 'transparent',
    },
    'GroupBox.h-3d-surface': {
        backgroundColor: 'transparent',
    },
    'ListBox.h-3d-surface > control > frame': {
        backgroundColor: 'transparent',
    },
    'Field > label, GroupBox > title': {
        color: 'var(--h-text, #1f2328)',
    },
    'Button, SegmentedControl option, ListBox option:selected, InfoTip bubble, Popup, Modal': {
        textShadow: 'none',
    },
};

let installed = false;

/** Installs `html3dDefaultSheet` once in the browser so Layer 1 backdrops show through 3D containers. */
export function installHtml3dDefaultsOnce(): void {
    if (!installed && typeof document !== 'undefined') {
        installed = true;
        installTheme(html3dDefaultSheet);
    }
}
