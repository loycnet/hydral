import { c, reactive } from '@loyc/hydral/react';
import { tuiHead } from '@loyc/hydral-tui';
import { TuiBrowserHost } from '@loyc/hydral-tui/browser';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { Mode } from './modes.js';
import { web } from './webModel.js';

const lineHeight = 18;

/** The terminal head, drawn as characters in the page, in a terminal as tall as the demo. */
export const terminalMode: Mode = {
    head: tuiHead,
    Frame: reactive(function TerminalFrame({ children }: { children: ReactNode }) {
        const element = useRef<HTMLDivElement>(null), [rows, setRows] = useState<number>();
        const colors = web.isDark ? { background: '#111111', color: '#d4d4d4' }
            : { background: '#f4f4f4', color: '#1f2328' };
        useEffect(() => {
            const measure = () => setRows(Math.max(10, Math.floor(element.current!.clientHeight / lineHeight)));
            measure();
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }, []);
        return (
            <div ref={element} className="terminal-page"
                 style={{ height: 'var(--demo-height, 100vh)', overflow: 'hidden', background: colors.background }}>
                {rows &&
                    <TuiBrowserHost {...colors} rows={rows} style={{ fontSize: lineHeight / 1.2 }}>
                        <c.Scroller direction="vertical">{children}</c.Scroller>
                    </TuiBrowserHost>}
            </div>
        );
    }),
};
