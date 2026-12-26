import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { holdValue } from '../../holders/holders.js';
import { useSplitPane } from './splitting.js';

describe('useSplitPane otherMinSize', () => {
    const children: [string, string] = ['A', 'B'];

    test('otherMinSize constrains the opposite pane symmetrically for left, right, top and bottom', () => {
        const leftSize = holdValue(200);
        const leftSplit = renderHook(() =>
            useSplitPane({ left: { size: leftSize, minSize: 100, otherMinSize: 150 }, children }, 500));
        expect([leftSplit.result.current.minSizes, leftSplit.result.current.activeMaxSize])
            .toEqual([[100, 150], 350]);
        act(() => leftSplit.result.current.activeSize!.set(420));
        expect(leftSize.get()).toBe(350);

        const rightSize = holdValue(200);
        const rightSplit = renderHook(() =>
            useSplitPane({ right: { size: rightSize, minSize: 120, otherMinSize: 180 }, children }, 500));
        expect([rightSplit.result.current.minSizes, rightSplit.result.current.activeMaxSize])
            .toEqual([[180, 120], 320]);
        act(() => rightSplit.result.current.activeSize!.set(400));
        expect(rightSize.get()).toBe(320);

        const topSplit = renderHook(() =>
            useSplitPane({ top: { size: 100, minSize: 60, otherMinSize: 90 }, children }, 300));
        expect([topSplit.result.current.minSizes, topSplit.result.current.activeMaxSize])
            .toEqual([[60, 90], 210]);

        const bottomSplit = renderHook(() =>
            useSplitPane({ bottom: { size: 100, minSize: 70, otherMinSize: 80 }, children }, 300));
        expect([bottomSplit.result.current.minSizes, bottomSplit.result.current.activeMaxSize])
            .toEqual([[80, 70], 220]);
    });

    test('when both sides are configured, minSizes uses the larger of minSize and opposite otherMinSize', () => {
        const both = renderHook(() => useSplitPane({
            left: { size: 200, minSize: 80, otherMinSize: 160 },
            right: { size: 200, minSize: 120, otherMinSize: 140 },
            children,
        }, 500));
        expect(both.result.current.minSizes).toEqual([140, 160]);
    });
});
