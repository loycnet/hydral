import type { StyleProperties } from './types.js';

/** The direction from a triangle's base to its tip. */
export type TrianglePointing = 'up' | 'down' | 'left' | 'right';

/** Gets the style of an empty box whose borders draw a triangle of the given color, such as a
 *  scroll bar's arrow: its base is `2 × halfBase` pixels long, and its height is 1.2 times
 *  `halfBase`, rounded to a whole pixel. */
export function getTriangleStyle(pointing: TrianglePointing, color: string, halfBase = 5): StyleProperties {
    const base = baseSides[pointing], tip = oppositeSides[base];
    const style: StyleProperties = { width: 0, height: 0 };
    for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
        style[`border${side}Style`] = 'solid';
        style[`border${side}Color`] = side === base ? color : 'transparent';
        style[`border${side}Width`] = side === base ? Math.round(halfBase * 1.2) : side === tip ? 0 : halfBase;
    }
    return style;
}

type Side = 'Top' | 'Right' | 'Bottom' | 'Left';

/** Maps each triangle direction to the border that draws its base. */
const baseSides: Record<TrianglePointing, Side> = { up: 'Bottom', down: 'Top', left: 'Right', right: 'Left' };
const oppositeSides: Record<Side, Side> = { Top: 'Bottom', Bottom: 'Top', Left: 'Right', Right: 'Left' };
