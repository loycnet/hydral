import { describe, expect, test } from 'vitest';

import { ListRowLayout, planRows, SumTree, type RowLayout, type RowSlot } from './rows.js';

describe('T40 SumTree', () => {
    test('sums, updates and finds entries', () => {
        const sums = new SumTree([3, 0, 5, 2, 7]);
        expect([sums.count, sums.total, sums.get(2)]).toEqual([5, 17, 5]);
        expect([0, 1, 2, 3, 4, 5].map(i => sums.sumBefore(i))).toEqual([0, 3, 3, 8, 10, 17]);
        sums.set(1, 4);
        expect([sums.total, sums.sumBefore(2), sums.get(1)]).toEqual([21, 7, 4]);
        // findIndex gives the entry whose range [sumBefore(i), sumBefore(i + 1)) holds the target
        expect([-5, 0, 2.9, 3, 6.9, 7, 20.9, 21, 99].map(t => sums.findIndex(t))).toEqual([0, 0, 0, 1, 1, 2, 4, 4, 4]);
    });

    test('findIndex skips empty entries', () => {
        expect(new SumTree([0, 0, 4, 0, 1]).findIndex(4)).toBe(4);
    });

    test('an empty SumTree has no entries', () => {
        const sums = new SumTree(0);
        expect([sums.count, sums.total, sums.findIndex(10)]).toEqual([0, 0, -1]);
    });

    test('a count and a fill value give equal entries', () => {
        const sums = new SumTree(1000, 2);
        expect([sums.total, sums.sumBefore(500), sums.findIndex(1001)]).toEqual([2000, 1000, 500]);
    });
});

describe('T41 ListRowLayout', () => {
    test('rows are estimated until measured', () => {
        const layout = new ListRowLayout(100, 20);
        expect([layout.totalHeight, layout.getRowTop(10), layout.findRowAt(205)]).toEqual([2000, 200, 10]);
        expect(layout.setRowHeight(5, 50)).toBe(true);
        expect(layout.setRowHeight(5, 50)).toBe(false);
        expect([layout.totalHeight, layout.getRowTop(10), layout.findRowAt(205), layout.getRowHeight(5)])
            .toEqual([2030, 230, 8, 50]);
    });
});

describe('T42 planRows', () => {
    const layout = new ListRowLayout(1000, 10);

    test('renders the rows near the visible part, with gaps for the others', () => {
        expect(planRows(layout, 500, 550, 20)).toEqual([
            { gapBefore: 48, height: 480 },
            ...rows(48, 57),
            { gapBefore: 1000, height: 10000 - 580 },
        ]);
    });

    test('pinned rows are rendered too', () => {
        expect(planRows(layout, 0, 30, 0, [999, 2, 500, 500])).toEqual([
            ...rows(0, 3), { gapBefore: 500, height: 4960 }, { row: 500 },
            { gapBefore: 999, height: 4980 }, { row: 999 },
        ]);
    });

    test('the plan fits rows of measured heights, and an empty list has no slots', () => {
        const measured = new ListRowLayout(10, 10);
        measured.setRowHeight(0, 100);
        expect(planRows(measured, 105, 115, 0)).toEqual([{ gapBefore: 1, height: 100 }, ...rows(1, 2),
                                                          { gapBefore: 10, height: 70 }]);
        expect(planRows(new ListRowLayout(0, 10), 0, 100, 50)).toEqual([]);
    });

    test('the heights of the slots add up to the height of the list', () => {
        const total = (slots: RowSlot[], l: RowLayout) =>
            slots.reduce((sum, s) => sum + ('row' in s ? l.getRowHeight(s.row) : s.height), 0);
        expect(total(planRows(layout, 4321, 4600, 100, [7, 800]), layout)).toBe(layout.totalHeight);
    });

    function rows(first: number, last: number): RowSlot[] {
        return Array.from({ length: last - first + 1 }, (_, i) => ({ row: first + i }));
    }
});
