import { useSizes } from '@loyc/hydral/impl';
import type { LayoutChangeEvent } from 'react-native';

export { getLength, NoSize } from '@loyc/hydral/impl';

/** Remembers the sizes of views that report them through `onLayout`. Give the view numbered `i`
 *  the prop `onLayout={onLayoutOf(i)}`; then `sizes[i]` is its size, or undefined until it is
 *  laid out. The widget renders again when a size changes. */
export function useLayoutSizes() {
    const [sizes, setSize] = useSizes();
    return [sizes, (i: number) => (e: LayoutChangeEvent) => setSize(i, e.nativeEvent.layout)] as const;
}
