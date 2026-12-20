import type { StyleSheet } from '@holders/core/css';
import { installTheme } from '@holders/html';

/** Phase 1 unlighted CSS additions for `@holders/three`: keeps 3D-backed containers transparent so
 *  Layer 1's lit WebGL surfaces shine through while preserving normal HTML widget chrome. */
export const threeDefaultSheet: StyleSheet = {
    'SplitPane:overlapping > pane.h-three-surface': {
        backgroundColor: 'transparent',
    },
    'SplitPane:overlapping > pane:not(:covered)': {
        boxShadow: '0 0 18px rgb(0 0 0 / 0.35)',
    },
    'Scroller.h-three-surface': {
        backgroundColor: 'transparent',
    },
    'GroupBox.h-three-surface': {
        backgroundColor: 'transparent',
    },
};

let installed = false;

/** Installs `threeDefaultSheet` once in the browser so Layer 1 backdrops show through 3D containers. */
export function installThreeDefaultsOnce(): void {
    if (!installed && typeof document !== 'undefined') {
        installed = true;
        installTheme(threeDefaultSheet);
    }
}
