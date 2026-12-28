import type { StyleSheet } from '@loyc/hydral/css';
import { joinClasses } from '@loyc/hydral/impl';
import { reactiveWithRef } from '@loyc/hydral/react';
import { Button as HtmlButton, type ButtonPropsWithRef } from '@loyc/hydral-html';

const handle = 'M10 13C3 18 3 38 10 43C62 33 142 47 232 39L292 39C296 32 296 24 292 17L232 17C142 25 62 9 10 13Z';
const head = 'M226 5L282 5C283 25 288 38 299 51C276 76 234 76 212 51C223 38 227 25 226 5Z';
const blood = 'M212 51C222 56 226 53 231 57C238 62 244 55 251 60C258 65 266 57 272 59C280 61 289 54 299 51'
    + 'C290 61 279 67 268 69C268 78 260 78 260 70L247 70C248 86 238 86 239 69C229 66 220 60 212 51Z';

/** A primary button in the shape of an axe. It is still the HTML head's button, with its keyboard
 *  support and focus, but only the axe takes clicks, not the corners around it. */
export const AxeButton = reactiveWithRef(function AxeButton(p: ButtonPropsWithRef) {
    return p.primary ? (
        <HtmlButton {...p} ref={p.forwardedRef} className={joinClasses('axe', p.className)}>
            <svg viewBox="0 0 304 84" width={304} height={84} aria-hidden style={{ position: 'absolute', inset: 0 }}>
                <defs>
                    <linearGradient id="axe-wood" x2="0" y2="1">
                        <stop offset="0" stopColor="#a8683a"/><stop offset="1" stopColor="#5b3016"/>
                    </linearGradient>
                    <linearGradient id="axe-steel" x2="0" y2="1">
                        <stop offset="0" stopColor="#59626a"/><stop offset="0.6" stopColor="#aab4bc"/>
                        <stop offset="1" stopColor="#f4f7f9"/>
                    </linearGradient>
                </defs>
                <g pointerEvents="all" stroke="#1a1208" strokeWidth={1.5} strokeLinejoin="round">
                    <path d={handle} fill="url(#axe-wood)"/>
                    <path d={head} fill="url(#axe-steel)"/>
                    <path d={blood} fill="#b3121d" stroke="none"/>
                </g>
            </svg>
            <span style={{ position: 'relative' }}>{p.children}</span>
        </HtmlButton>
    ) : <HtmlButton {...p} ref={p.forwardedRef}/>;
});

export const axeSheet: StyleSheet = {
    'Button.axe': {
        position: 'relative', boxSizing: 'border-box', width: 304, height: 84, padding: '0 90px 28px 16px',
        border: 'none', background: 'none', color: '#fff3e0', fontWeight: 700, fontSize: '1.05em',
        textShadow: '0 1px 2px #000000', pointerEvents: 'none', // except the <svg>'s shapes
        transformOrigin: '0 40%', transition: 'transform 0.12s',
        filter: 'drop-shadow(0 4px 4px rgb(0 0 0 / 0.45))',
        '&:hover': { background: 'none', transform: 'rotate(-4deg)' },
        '&:active': { background: 'none', boxShadow: 'none', padding: '0 90px 28px 16px', transform: 'rotate(5deg)' },
        '&:focus-visible': { outline: 'none', filter: 'drop-shadow(0 0 3px var(--h-accent, #0b63c5)) brightness(1.15)' },
    },
};
