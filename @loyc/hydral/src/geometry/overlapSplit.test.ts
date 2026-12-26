import { describe, expect, test } from 'vitest';

import { computeOverlapSplit } from './overlapSplit.js';

describe('T40 computeOverlapSplit', () => {
    test('when both panes fit, lastResized keeps its preferred size regardless of focus', () => {
        expect(computeOverlapSplit(1000, [300, 400], [0, 0], 0, 0))
            .toEqual({ sizes: [300, 700], separatorAt: 300, overlapping: false });
        expect(computeOverlapSplit(1000, [300, 400], [0, 0], 1, 0))
            .toEqual({ sizes: [300, 700], separatorAt: 300, overlapping: false });
        expect(computeOverlapSplit(1000, [300, 400], [0, 0], 0, 1))
            .toEqual({ sizes: [600, 400], separatorAt: 600, overlapping: false });
        expect(computeOverlapSplit(1000, [300, 400], [0, 0], 1, 1))
            .toEqual({ sizes: [600, 400], separatorAt: 600, overlapping: false });
    });

    test('when they do not fit, the panes keep their preferred sizes and overlap', () => {
        expect(computeOverlapSplit(500, [300, 400], [0, 0], 0))
            .toEqual({ sizes: [300, 400], separatorAt: 300, overlapping: true });
        expect(computeOverlapSplit(500, [300, 400], [0, 0], 1))
            .toEqual({ sizes: [300, 400], separatorAt: 100, overlapping: true });
    });

    test('preferred sizes respect minimums, up to the size of the container', () => {
        expect(computeOverlapSplit(250, [300, 100], [0, 150], 1))
            .toEqual({ sizes: [250 - 250 / 3, 150], separatorAt: 100, overlapping: true });
    });

    test('a pane leaves the minimum size of the pane that it covers visible, up to a third of the container', () => {
        expect(computeOverlapSplit(600, [900, 900], [120, 80], 0))
            .toEqual({ sizes: [520, 480], separatorAt: 520, overlapping: true });
        expect(computeOverlapSplit(300, [900, 900], [120, 120], 1))
            .toEqual({ sizes: [200, 200], separatorAt: 100, overlapping: true });
    });

    test('with an unknown container size, each pane gets its preferred size', () => {
        expect(computeOverlapSplit(0, [300, 400], [0, 0], 1))
            .toEqual({ sizes: [300, 400], separatorAt: 300, overlapping: false });
    });
});
