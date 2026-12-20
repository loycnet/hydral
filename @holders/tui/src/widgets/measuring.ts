import type { WindowArea } from '@holders/core/react';
import { useState } from 'react';

import type { HostStyle } from '../host/nodes.js';

// Measuring host nodes after layout, as the React Native head does with `onLayout`.

/** The width and height of a node, in layout pixels. */
export interface Size {
    width: number;
    height: number;
}

/** The size used until a node reports its own. */
export const noSize: Size = { width: 0, height: 0 };

/** Remembers the sizes of host nodes that report them through `onLayout`. Give the node numbered
 *  `i` the prop `onLayout={onLayoutOf(i)}`; then `sizes[i]` is its size, or undefined until it is
 *  laid out. The widget renders again when a size changes, but not when a node only moves. */
export function useLayoutSizes() {
    const [sizes, setSizes] = useState<ReadonlyArray<Size | undefined>>([]);
    const onLayoutOf = (i: number) => ({ width, height }: Required<WindowArea>) => {
        setSizes(old => {
            if (old[i]?.width === width && old[i]?.height === height)
                return old;
            const next = [...old];
            next[i] = { width, height };
            return next;
        });
    };
    return [sizes, onLayoutOf] as const;
}

/** The length of a size along an axis: its width if `horizontal`, else its height. */
export function getLength(size: Size | undefined, horizontal: boolean): number {
    return !size ? 0 : horizontal ? size.width : size.height;
}

/** Gets a computed style with a width and a height of its widget's own where the style leaves them
 *  `auto` (a computed style has every property), as a scroll bar's length or an `<svg>`'s `width`
 *  attribute gives way to CSS. */
export function replaceAutoSizes(style: HostStyle, sizes: { width?: number | string; height?: number | string })
    : HostStyle {
    return {
        ...style,
        width: style.width === 'auto' && sizes.width !== undefined ? sizes.width : style.width,
        height: style.height === 'auto' && sizes.height !== undefined ? sizes.height : style.height,
    };
}
