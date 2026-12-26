import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { useRowPlan } from './useRowPlan.js';

describe('T50 useRowPlan', () => {
    test('finds where to scroll to show a row, scrolling as little as possible', () => {
        const { result } = renderHook(() => useRowPlan(100, 20, true, []));
        act(() => {
            result.current.setRowHeight(10, 50);
            result.current.setVisiblePart(100, 300);
        });
        const plan = result.current;
        // Row 10 spans 200 to 250, row 20 spans 430 to 450, and row 2 spans 40 to 60
        expect([plan.findScrollToShow(10), plan.findScrollToShow(20), plan.findScrollToShow(2)])
            .toEqual([undefined, 250, 40]);
        expect([plan.findScrollToShow(-1), plan.findScrollToShow(100)]).toEqual([undefined, undefined]);
    });

    test('T110 leaves room for a row -1 before the list, which slots leave out', () => {
        const { result } = renderHook(() => useRowPlan(1000, 20, true, [], true));
        act(() => {
            result.current.setRowHeight(-1, 5000);
            result.current.setVisiblePart(5100, 5200);
        });
        const plan = result.current;
        expect([plan.getRowTop(-1), plan.getRowTop(0), plan.getRowTop(1000)]).toEqual([0, 5000, 25000]);
        // Rows 5 to 10 are visible, and 300 pixels are 15 rows
        expect(plan.slots[plan.slots.length - 2]).toEqual({ row: 25 });
        expect([plan.findScrollToShow(-1), plan.findScrollToShow(3), plan.findScrollToShow(7)])
            .toEqual([0, 5060, undefined]);
    });

    test('T113 estimates the height of row -1 again when rowHeight changes', () => {
        const { result, rerender } = renderHook(rowHeight => useRowPlan(10, rowHeight, true, [], true),
                                                { initialProps: 20 });
        rerender(40);
        expect([result.current.getRowTop(0), result.current.getRowTop(1)]).toEqual([40, 80]);
    });

    test('renders again only when the rows near the visible part change', () => {
        let renders = 0;
        const { result } = renderHook(() => {
            renders++;
            return useRowPlan(1000, 20, true, []);
        });
        // Without layout, the visible part is 600 pixels tall, so the same rows are near it
        act(() => result.current.setVisiblePart(0));
        act(() => result.current.setVisiblePart(10, 610));
        act(() => result.current.setRowHeight(0, 0)); // a row that is not laid out
        expect(renders).toBe(1);
        act(() => result.current.setVisiblePart(5000, 5400));
        expect([renders, result.current.slots.some(slot => 'row' in slot && slot.row === 250)]).toEqual([2, true]);
    });
});
