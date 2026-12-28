import { reactive } from '@loyc/hydral/react';
import { htmlHead } from '@loyc/hydral-html';
import type { CSSProperties, ReactNode } from 'react';

import type { Mode } from './modes.js';
import { getPageColors } from './pageColors.js';
import { web } from './webModel.js';

/** A plain page, whose colors the HTML head's widgets follow. */
export const PageFrame = reactive(function PageFrame({ children }: { children: ReactNode }) {
    const style: Record<string, string> = {
        minHeight: 'var(--demo-height, 100vh)', color: 'var(--h-text, #1f2328)', background: 'var(--h-background)',
        '--h-background': '#f6f8fa', ...getPageColors(web.isDark),
    };
    return <div className="page" style={style as CSSProperties}>{children}</div>;
});

export const htmlMode: Mode = { head: htmlHead, Frame: PageFrame };
