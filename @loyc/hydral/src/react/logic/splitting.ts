import type { Holder } from '../../holders/holders.js';
import { useHeldState, useHeldStateIfMissing, useHeldStateIfNotHolder } from '../all-purpose/hooks.js';
import type { SplitPaneProps, SplitPaneSide } from '../contracts/layoutContracts.js';

// Head-neutral behavior and geometry of a SplitPane. Pane 0 is the left or top pane, and pane 1
// the right or bottom pane.

/** Identifies the left/top pane (0) or the right/bottom pane (1). */
export type PaneIndex = 0 | 1;

/** What `useSplitPane` works out about a SplitPane from its props. */
export interface SplitPaneLogic {
    /** True if the panes are side by side (`left` or `right` is given), false if stacked. */
    horizontal: boolean;
    /** The settings of each pane, if given. */
    sides: [SplitPaneSide | undefined, SplitPaneSide | undefined];
    /** The size of each pane that has settings, from its holder or its state. */
    sizes: [number | undefined, number | undefined];
    minSizes: [number, number];
    /** When both panes have settings, where they go (see `computeOverlapSplit`). */
    overlap: OverlapSplit | undefined;
    /** The pane drawn on top when the panes overlap. */
    focused: PaneIndex;
    /** The pane that had focus when the separator was last moved; when both panes fit, it keeps
     *  its preferred size and the other pane takes the leftover space. */
    lastResized: PaneIndex;
    /** Brings a pane to the front, e.g. when it is clicked or gets the keyboard focus. */
    focus(pane: PaneIndex): void;
    /** The pane whose size the separator changes: the one with settings, or the focused one if
     *  both have settings. Undefined if neither has settings. */
    active: PaneIndex | undefined;
    /** The active pane's size, limited to the space available, in a holder whose `set` applies
     *  `clampSize`, the minimum sizes and the space available. The separator changes it. */
    activeSize: Holder<number> | undefined;
    /** The largest size of the active pane, or undefined if the space available is unknown. */
    activeMaxSize: number | undefined;
    /** 1 if the active pane grows as the separator moves right or down, -1 if it shrinks. */
    perPixel: 1 | -1;
    /** The pixels that an arrow key moves the separator: `inSeparator.keyStep`, or 10. */
    keyStep: number;
}

/** Head-neutral behavior of a SplitPane. `available` is the space in pixels, along the split,
 *  that the panes share: the size of both panes together if one has settings, or the size of
 *  the container if both do; 0 if unknown. Then the space does not limit the active pane. */
export function useSplitPane(p: SplitPaneProps, available: number): SplitPaneLogic {
    const { horizontal, sides } = getSplitPaneSides(p);
    const holders = [useHeldStateIfNotHolder(sides[0]?.size ?? 0), useHeldStateIfNotHolder(sides[1]?.size ?? 0)];
    const focusedPane = useHeldStateIfMissing<PaneIndex>(p.focused, 1);
    const lastResizedPane = useHeldState<PaneIndex>(1);
    const [size0, size1] = [sides[0] && holders[0].get(), sides[1] && holders[1].get()];
    const minSizes: [number, number] = [
        Math.max(sides[0]?.minSize ?? 0, sides[1]?.otherMinSize ?? 0),
        Math.max(sides[1]?.minSize ?? 0, sides[0]?.otherMinSize ?? 0),
    ];
    const focused = focusedPane.get(), lastResized = lastResizedPane.get();
    const overlap = size0 !== undefined && size1 !== undefined
        ? computeOverlapSplit(available, [size0, size1], minSizes, focused, lastResized) : undefined;
    const active = overlap ? focused : sides[0] ? 0 : sides[1] ? 1 : undefined;
    const activeSide = active === undefined ? undefined : sides[active];
    const activeMaxSize = active === undefined || available <= 0 ? undefined
        : overlap ? getMaxOverlapSize(available, minSizes[1 - active])
        : Math.max(minSizes[active], available - minSizes[1 - active]);
    const activeSize = active === undefined || !activeSide ? undefined
        : holdLimitedSize(holders[active], activeSide, minSizes[active], activeMaxSize,
                          overlap?.sizes[active], overlap ? () => lastResizedPane.set(active) : undefined);
    return {
        horizontal, sides, sizes: [size0, size1], minSizes, overlap, focused, lastResized, active, activeSize,
        activeMaxSize,
        perPixel: active === 1 ? -1 : 1,
        keyStep: p.inSeparator?.keyStep ?? 10,
        focus(pane: PaneIndex) {
            if (overlap && pane !== focusedPane.get())
                focusedPane.set(pane);
        },
    };
}

/** Gets a SplitPane's orientation and each pane's settings, for a head that needs them before
 *  calling `useSplitPane`, e.g. to measure the space available. */
export function getSplitPaneSides(p: SplitPaneProps): Pick<SplitPaneLogic, 'horizontal' | 'sides'> {
    const horizontal = !!(p.left || p.right);
    return { horizontal, sides: horizontal ? [p.left, p.right] : [p.top, p.bottom] };
}

/** An inline style that places a pane or the separator of a SplitPane, in pixels. It is valid as a
 *  React DOM style and as a React Native style. */
export interface SplitPaneLayout {
    position?: 'absolute';
    zIndex?: number;
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
    width?: number;
    height?: number;
    minWidth?: number;
    minHeight?: number;
    flexGrow?: number;
    flexShrink?: number;
    flexBasis?: number;
}

/** Gets the style that places a pane: in a flex row or column if one pane has settings, or at its
 *  end of the container if both do. */
export function getPaneLayout(split: SplitPaneLogic, i: PaneIndex): SplitPaneLayout {
    if (split.overlap) {
        const atStart = i === 0 ? 0 : undefined, atEnd = i === 1 ? 0 : undefined, size = split.overlap.sizes[i];
        return {
            position: 'absolute', zIndex: split.focused === i ? 2 : 1,
            ...split.horizontal ? { top: 0, bottom: 0, left: atStart, right: atEnd, width: size }
                                : { left: 0, right: 0, top: atStart, bottom: atEnd, height: size },
        };
    } else {
        // The pane with settings gets a width or height, not a flex basis: on Android, React
        // Native 0.89 kept a pane's first width when its flexBasis changed
        const size = split.sizes[i], min = split.minSizes[i];
        return { flexGrow: size === undefined ? 1 : 0, flexShrink: 1, ...size === undefined ? { flexBasis: 0 } : {},
                 ...split.horizontal ? { width: size, minWidth: min } : { height: size, minHeight: min } };
    }
}

/** Gets the inline style that places the separator over the panes, if both have settings. */
export function getSeparatorPosition(split: SplitPaneLogic): SplitPaneLayout | undefined {
    const at = split.overlap?.separatorAt;
    return at === undefined ? undefined
        : split.horizontal ? { position: 'absolute', top: 0, bottom: 0, left: at }
        : { position: 'absolute', left: 0, right: 0, top: at };
}

/** Wraps a pane's size in a holder that keeps it between `min` and `max`, and applies the pane's
 *  `clampSize` to sizes proposed by the user. When `renderedSize` is given (both panes have
 *  sizes), `get()` reports it so dragging starts from the separator's current position without
 *  jumping; `onResize`, if given, runs on each `set()`. */
function holdLimitedSize(holder: Holder<number>, side: SplitPaneSide, min: number, max: number | undefined,
                         renderedSize?: number, onResize?: () => void)
    : Holder<number> {
    const limit = (size: number) => Math.min(max ?? Infinity, Math.max(min, size));
    return {
        get: () => renderedSize ?? limit(holder.get()),
        set(proposed: number) {
            onResize?.();
            holder.set(limit(side.clampSize ? side.clampSize(proposed) : proposed));
        },
    };
}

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
function getMaxOverlapSize(available: number, otherMinSize: number): number {
    return available - Math.min(otherMinSize, available / 3);
}
