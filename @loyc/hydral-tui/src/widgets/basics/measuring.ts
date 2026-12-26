import type { Size } from '@loyc/hydral';
import { useSizes } from '@loyc/hydral/impl';

import type { HostStyle } from '../../host/nodes.js';

export type { Size } from '@loyc/hydral';
export { getLength, NoSize } from '@loyc/hydral/impl';

// Measuring host nodes after layout, as the React Native head does with `onLayout`.

/** Remembers the sizes of host nodes that report them through `onLayout`. Give the node numbered
 *  `i` the prop `onLayout={onLayoutOf(i)}`; then `sizes[i]` is its size, or undefined until it is
 *  laid out. The widget renders again when a size changes, but not when a node only moves. */
export function useLayoutSizes() {
    const [sizes, setSize] = useSizes();
    return [sizes, (i: number) => (size: Size) => setSize(i, size)] as const;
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
