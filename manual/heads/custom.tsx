import type { CSSProperties } from 'react';

import { blocksHead } from '../../demo/blocks/head.js';
import { getPageColors } from '../../demo/web/pageColors.js';
import { setUpHead } from './demoHost.js';

export const mountDemo = setUpHead(blocksHead, (example, { isDark }) => (
    <div style={getPageColors(isDark) as CSSProperties}>{example}</div>
), { '@loyc/hydral-html': () => import('@loyc/hydral-html') });
