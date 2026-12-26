/** Identifies the left/top pane (0) or the right/bottom pane (1). */
export type PaneIndex = 0 | 1;

/** Where the panes of a SplitPane go when both have preferred sizes, from `computeOverlapSplit`. */
export interface OverlapSplit {
    /** The size of each pane, in pixels along the split. */
    sizes: [number, number];
    /** The distance in pixels from the container's left or top edge to the separator. */
    separatorAt: number;
    /** Whether the panes overlap, with the focused pane on top. */
    overlapping: boolean;
}

/** Computes where the panes of a SplitPane go when both have preferred sizes. When both
 *  fit in the `available` space, `lastResized` keeps its preferred size and the other pane takes
 *  the space left over, so switching focus does not move the separator. When they do not fit, each
 *  pane gets its preferred size, capped to leave the other pane's minimum visible (up to a third
 *  of the container), even if its own minimum is larger, and
 *  the panes overlap with `focused` on top. If `available` is 0 (unknown), each pane gets its
 *  preferred size. */
export function computeOverlapSplit(available: number, preferred: readonly [number, number],
                                    minSizes: readonly [number, number], focused: PaneIndex,
                                    lastResized: PaneIndex = focused): OverlapSplit {
    const first = Math.max(minSizes[0], preferred[0]), second = Math.max(minSizes[1], preferred[1]);
    if (available <= 0) {
        return { sizes: [first, second], separatorAt: first, overlapping: false };
    } else if (first + second <= available) {
        const firstSize = lastResized === 0 ? first : available - second;
        return { sizes: [firstSize, available - firstSize], separatorAt: firstSize, overlapping: false };
    } else {
        const sizes: [number, number] = [Math.min(getMaxOverlapSize(available, minSizes[1]), first),
                                         Math.min(getMaxOverlapSize(available, minSizes[0]), second)];
        return { sizes, separatorAt: focused === 0 ? sizes[0] : available - sizes[1], overlapping: true };
    }
}

/** Gets the largest size of a pane that can overlap the other one: it leaves uncovered as much of
 *  the other pane as that one's minimum size, so that the user can click it to bring it to the
 *  front, but no more than a third of the container. */
export function getMaxOverlapSize(available: number, otherMinSize: number): number {
    return available - Math.min(otherMinSize, available / 3);
}
