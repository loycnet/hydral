import { html3dHead, Stage3d } from '@loyc/hydral-html-3d';
import { c } from '@loyc/hydral/react';

import { setUpHead } from './demoHost.js';

export const mountDemo = setUpHead(html3dHead, (example, { isDark, size }) => size ? (
    <Stage3d mode={isDark ? 'dark' : 'light'} bezel={false} showLightFixtures={false} style={size}>{example}</Stage3d>
) : (
    <Stage3d mode={isDark ? 'dark' : 'light'} scrollable style={{ height: 'max(260px, var(--demo-height, 0px))' }}>
        <c.GroupBox>{example}</c.GroupBox>
    </Stage3d>
), { '@loyc/hydral-html-3d': () => import('@loyc/hydral-html-3d') });
