import { htmlHead } from '@loyc/hydral-html';
import type { CSSProperties } from 'react';

import { getPageColors } from '../../demo/web/pageColors.js';
import { setUpHead } from './demoHost.js';

export const mountDemo = setUpHead(htmlHead, (example, { isDark }) => (
    <div style={getPageColors(isDark) as CSSProperties}>{example}</div>
), { '@loyc/hydral-html': () => import('@loyc/hydral-html') });
