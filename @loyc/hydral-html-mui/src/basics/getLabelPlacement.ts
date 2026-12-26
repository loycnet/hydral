import type { LabelPlacement } from '@loyc/hydral/react';

/** Gets where an editor's label goes: its resolved `labelPlacement`, or this head's default,
 *  `border`, if neither the props nor `LabelPlacementContext` supplied one. */
export function getLabelPlacement(p: { labelPlacement?: LabelPlacement }): LabelPlacement {
    return p.labelPlacement ?? 'border';
}
