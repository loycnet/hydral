import { useState } from 'react';

import type { Size } from '../../all-purpose/geometry.js';

// For heads whose elements report their sizes after layout, rather than being measured on demand.

/** Remembers the sizes of numbered elements: `sizes[i]` is what `setSize(i, size)` stored, or
 *  undefined until then. The widget renders again when a size changes. */
export function useSizes() {
    const [sizes, setSizes] = useState<ReadonlyArray<Size | undefined>>([]);
    const setSize = (i: number, { width, height }: Size) => {
        setSizes(old => {
            if (old[i]?.width === width && old[i]?.height === height)
                return old;
            const next = [...old];
            next[i] = { width, height };
            return next;
        });
    };
    return [sizes, setSize] as const;
}
