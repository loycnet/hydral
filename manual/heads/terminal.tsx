import { tuiHead } from '@loyc/hydral-tui';
import { TuiBrowserHost } from '@loyc/hydral-tui/browser';
import { c } from '@loyc/hydral/react';

import { setUpHead } from './demoHost.js';

export const mountDemo = setUpHead(tuiHead, (example, { isDark, size, labelPlacement }) => {
    const background = isDark ? '#111111' : '#f4f4f4';
    // A button right below a framed field would cover the bottom of its frame
    const buttonStyle = labelPlacement === 'border' && { '& FlexCol > Button': { marginTop: 20 } };
    const page = <c.Div style={{ '--h-background': background, ...buttonStyle }}>{example}</c.Div>;
    const colors = { background, color: isDark ? '#d4d4d4' : '#1f2328' };
    return size ? (
        // Characters of 10 by 20 pixels, as wide as those of its font are for every reader
        <TuiBrowserHost {...colors} columns={size.width / 10} rows={size.height / 20}
                        style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 20 / 1.2 }}>
            {page}
        </TuiBrowserHost>
    ) : (
        <div style={{ padding: 12, borderRadius: 6, background }}>
            <TuiBrowserHost {...colors} inline rows={30}>{page}</TuiBrowserHost>
        </div>
    );
}, { '@loyc/hydral-tui': () => import('@loyc/hydral-tui') });
