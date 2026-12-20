import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** The width and height of a view, in pixels. */
export interface Size {
    width: number;
    height: number;
}

/** The dimensions used until a view reports its size. */
export const noSize: Size = { width: 0, height: 0 };

/** Remembers the sizes of views that report them through `onLayout`. Give the view numbered `i`
 *  the prop `onLayout={onLayoutOf(i)}`; then `sizes[i]` is its size, or undefined until it is
 *  laid out. The widget renders again when a size changes. */
export function useLayoutSizes() {
    const [sizes, setSizes] = useState<ReadonlyArray<Size | undefined>>([]);
    const onLayoutOf = (i: number) => (e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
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
