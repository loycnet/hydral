import type { Insets, Size } from '../all-purpose/geometry.js';

/** Where an adornment goes. The first word names the edge of a Scroller's visible area that it
 *  hugs; the second names the end of that edge where its stack starts, or `center` for a stack
 *  centered on the edge. Adornments with the same placement stack along the edge in the order
 *  given, so two `top-right` adornments sit side by side, and two `right-top` ones above each
 *  other. */
export type AdornmentPlacement =
    | 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'
    | 'left-top' | 'left-center' | 'left-bottom' | 'right-top' | 'right-center' | 'right-bottom';

/** An adornment's placement and measured size, for `layOutAdornments`. */
export interface AdornmentBox {
    at: AdornmentPlacement;
    width: number;
    height: number;
}

/** Where `layOutAdornments` puts an adornment: `x` is the distance in pixels from the visible
 *  area's edge named by `fromX` to the adornment's nearest edge, or for `'center'`, from the
 *  area's center line to the adornment's left edge (often negative). `y` is likewise. */
export interface AdornmentPosition {
    x: number;
    y: number;
    fromX: 'left' | 'center' | 'right';
    fromY: 'top' | 'center' | 'bottom';
}

/** Adornment positions and reserved scroll room, from `layOutAdornments`. */
export interface AdornmentLayout {
    /** The position of each adornment, in the order given. */
    positions: AdornmentPosition[];
    /** The extra scroll room at each edge: the thickness of the thickest adornment there. */
    insets: Insets;
}

/** Lays out a Scroller's adornments. Adornments with the same placement form a stack along their
 *  edge, starting at the end that the placement names, in the order given, with `gap` pixels
 *  between them; a `center` stack is centered on its edge. Two stacks that start at the same
 *  corner (such as `top-right` and `right-top`) would overlap, so the stack whose first
 *  adornment comes later in `boxes` starts `gap` pixels past the other stack's thickness. */
export function layOutAdornments(boxes: readonly AdornmentBox[], gap: number): AdornmentLayout {
    const insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
    const stacks = new Map<string, number[]>(); // indexes of the boxes in each place
    boxes.forEach((box, i) => {
        const edge = getEdge(box.at);
        insets[edge] = Math.max(insets[edge], getThickness(box));
        const stack = stacks.get(box.at);
        if (stack)
            stack.push(i);
        else
            stacks.set(box.at, [i]);
    });
    const positions: AdornmentPosition[] = [];
    for (const [at, stack] of stacks) {
        const [edge, end] = at.split('-') as [Edge, Edge | 'center'];
        let offset = 0;
        if (end === 'center') {
            offset = -(sumOf(stack, getLength) + gap * (stack.length - 1)) / 2;
        } else {
            const crossing = stacks.get(`${end}-${edge}`);
            if (crossing && crossing[0] < stack[0])
                offset = Math.max(...crossing.map(i => getThickness(boxes[i]))) + gap;
        }
        for (const i of stack) {
            positions[i] = edge === 'top' || edge === 'bottom'
                ? { fromY: edge, y: 0, fromX: end as AdornmentPosition['fromX'], x: offset }
                : { fromX: edge, x: 0, fromY: end as AdornmentPosition['fromY'], y: offset };
            offset += getLength(i) + gap;
        }
    }
    return { positions, insets };

    // The adornment's size along its edge
    function getLength(i: number): number {
        const box = boxes[i];
        return isOnTopOrBottom(box.at) ? box.width : box.height;
    }
}

/** The style that puts an adornment in its place, from `getAdornmentStyle`. It is valid as a style
 *  of React Native and of the terminal head. */
export interface AdornmentStyle {
    flexDirection: 'row' | 'column';
    maxWidth?: number;
    maxHeight?: number;
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
}

/** Gets the style that puts an adornment where `layOutAdornments` said, in a viewport of the given
 *  size, clear of the platform's scroll bars, whose thickness is `bars`. Its content runs along its
 *  edge, and shrinks to the room left there (a scroll bar has `flexShrink: 1`). */
export function getAdornmentStyle(at: AdornmentPlacement, position: AdornmentPosition, view: Size,
                                  bars: Size = { width: 0, height: 0 }): AdornmentStyle {
    const { fromX, x, fromY, y } = position;
    return {
        flexDirection: isOnTopOrBottom(at) ? 'row' : 'column',
        maxWidth: view.width ? Math.max(0, view.width - (fromX === 'center' ? 0 : x)) : undefined,
        maxHeight: view.height ? Math.max(0, view.height - (fromY === 'center' ? 0 : y)) : undefined,
        left: fromX === 'left' ? x : fromX === 'center' ? view.width / 2 + x : undefined,
        right: fromX === 'right' ? x + bars.width : undefined,
        top: fromY === 'top' ? y : fromY === 'center' ? view.height / 2 + y : undefined,
        bottom: fromY === 'bottom' ? y + bars.height : undefined,
    };
}

type Edge = keyof Insets;

function getEdge(at: AdornmentPlacement): Edge {
    return at.slice(0, at.indexOf('-')) as Edge;
}

/** Reports whether the place is on the top or bottom edge, so its stack runs across the area. */
export function isOnTopOrBottom(at: AdornmentPlacement): boolean {
    return at.startsWith('top') || at.startsWith('bottom');
}

/** The adornment's size away from its edge. */
function getThickness(box: AdornmentBox): number {
    return isOnTopOrBottom(box.at) ? box.height : box.width;
}

function sumOf(indexes: readonly number[], getValue: (i: number) => number): number {
    return indexes.reduce((sum, i) => sum + getValue(i), 0);
}
