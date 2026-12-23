import { htmlHead } from '@loyc/hydral-html';
import type { CSSProperties } from 'react';

import { setUpHead } from './demoHost.js';

const darkColors: Record<string, string> = {
    '--h-text': '#e3e3e3', '--h-muted': '#a8adb5', '--h-line': '#5a5f68', '--h-field': '#26282c',
    '--h-background': '#1b1b1d', '--h-btn-default': '#3a3d43', '--h-btn-default-text': '#e3e3e3',
};

export const mountDemo = setUpHead(htmlHead, (example, { isDark }) => (
    <div style={{ colorScheme: isDark ? 'dark' : 'light', ...isDark ? darkColors : {} } as CSSProperties}>{example}</div>
), { '@loyc/hydral-html': () => import('@loyc/hydral-html') });
