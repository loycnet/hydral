import { tuiHead } from '@loyc/hydra-tui';
import { TuiBrowserHost } from '@loyc/hydra-tui/browser';

import { setUpHead } from './demoHost.js';

export const mountDemo = setUpHead(tuiHead, (example, isDark) => {
    const background = isDark ? '#111111' : '#f4f4f4';
    return (
        <div style={{ padding: 12, borderRadius: 6, background }}>
            <TuiBrowserHost inline rows={30} background={background} color={isDark ? '#d4d4d4' : '#1f2328'}>
                {example}
            </TuiBrowserHost>
        </div>
    );
}, { '@loyc/hydra-tui': () => import('@loyc/hydra-tui') });
