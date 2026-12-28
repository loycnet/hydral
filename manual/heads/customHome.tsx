import { Stage3d } from '@loyc/hydral-html-3d';

import { columnsHead } from '../src/home/columns/head';
import { setUpHead } from './demoHost.js';

/** The custom head of the homepage's form (the rest of the site shows custom.tsx). */
export const mountDemo = setUpHead(columnsHead, (example, { isDark }) => (
    <Stage3d mode={isDark ? 'dark' : 'light'} bezel={false} showLightFixtures={false} style={{ height: 322 }}
             stageSurface={{ bumpKind: 'wood', bumpScale: 0.9, roughness: 0.4, metalness: 0.05, seed: 3, lights: false }}>
        <div style={{ padding: '6px 12px' }}>{example}</div>
    </Stage3d>
), { '@loyc/hydral-html-3d': () => import('@loyc/hydral-html-3d') });
