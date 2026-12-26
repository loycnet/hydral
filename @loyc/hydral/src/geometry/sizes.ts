import type { Size } from '../all-purpose/geometry.js';

/** The size used until an element reports its own. */
export const NoSize: Size = { width: 0, height: 0 };

/** Gets a size along an axis: its width if `horizontal`, else its height; 0 if unmeasured. */
export function getLength(size: Size | undefined, horizontal: boolean): number {
    return !size ? 0 : horizontal ? size.width : size.height;
}
