import { describe, expect, test } from 'vitest';

import { RowTreeNode } from './rowTree.js';
import { planRows } from './rows.js';

describe('T43 RowTreeNode', () => {
    /** root: A, B (B1, B2 (B2a)), C; every row 10 pixels tall */
    function makeTree() {
        const root = new RowTreeNode('root', 0);
        const [a, b, c] = root.setChildren(['A', 'B', 'C'], 10);
        const [b1, b2] = b.setChildren(['B1', 'B2'], 10);
        const [b2a] = b2.setChildren(['B2a'], 10);
        return { root, a, b, c, b1, b2, b2a };
    }
    const shownItems = (root: RowTreeNode<string>) =>
        Array.from({ length: root.count }, (_, i) => root.getNodeAt(i).item);

    test('shows the rows of expanded nodes', () => {
        const { root, b, b2 } = makeTree();
        expect(shownItems(root)).toEqual(['A', 'B', 'C']);
        b.setExpanded(true);
        expect(shownItems(root)).toEqual(['A', 'B', 'B1', 'B2', 'C']);
        b2.setExpanded(true);
        expect(shownItems(root)).toEqual(['A', 'B', 'B1', 'B2', 'B2a', 'C']);
        expect(root.totalHeight).toBe(60);
        b.setExpanded(false);
        expect([shownItems(root), root.totalHeight]).toEqual([['A', 'B', 'C'], 30]);
    });

    test('expanding a node inside a collapsed one shows nothing until the outer one expands', () => {
        const { root, b, b2 } = makeTree();
        b2.setExpanded(true);
        expect(root.count).toBe(3);
        b.setExpanded(true);
        expect(root.count).toBe(6);
    });

    test('finds the index of a node, or -1 if it is hidden', () => {
        const { root, b, b2, b2a, c, b1 } = makeTree();
        b.setExpanded(true);
        expect([b, b1, b2, b2a, c].map(node => root.getIndexOf(node))).toEqual([1, 2, 3, -1, 4]);
        expect(b2.getIndexOf(b2a)).toBe(0);
    });

    test('finds rows by position when they differ in height', () => {
        const { root, b, b1, b2 } = makeTree();
        b.setExpanded(true);
        b1.setHeight(25);
        b2.setExpanded(true);
        // A 0-10, B 10-20, B1 20-45, B2 45-55, B2a 55-65, C 65-75
        expect([0, 19, 20, 44.5, 45, 56, 65, 99, -5].map(y => root.getNodeAt(root.findRowAt(y)).item))
            .toEqual(['A', 'B', 'B1', 'B1', 'B2', 'B2a', 'C', 'C', 'A']);
        expect([0, 1, 2, 3, 4, 5, 6].map(i => root.getRowTop(i))).toEqual([0, 10, 20, 45, 55, 65, 75]);
        expect(root.getRowHeight(2)).toBe(25);
    });

    test('a node is a RowLayout for planRows', () => {
        const root = new RowTreeNode('root', 0);
        const groups = root.setChildren(Array.from({ length: 100 }, (_, i) => `G${i}`), 20);
        for (const group of groups) {
            group.setChildren(Array.from({ length: 100 }, (_, i) => `${group.item}.${i}`), 20);
            group.setExpanded(true);
        }
        // 10,100 rows; row 5050 (G50) starts at 101,000 pixels
        expect(root.count).toBe(10100);
        const slots = planRows(root, 101000, 101040, 0);
        expect(slots.filter(slot => 'row' in slot).map(slot => 'row' in slot && root.getNodeAt(slot.row).item))
            .toEqual(['G50', 'G50.0', 'G50.1']);
        groups[10].setExpanded(false);
        expect([root.count, root.getIndexOf(groups[50])]).toEqual([10000, 4950]);
    });

    test('an empty tree has no rows', () => {
        const root = new RowTreeNode('root', 0);
        expect([root.count, root.findRowAt(10), planRows(root, 0, 100, 0)]).toEqual([0, -1, []]);
    });

    test('Regression_2026_12_ReplacedChildrenCannotChangeTheTree', () => {
        const { root, b, b1 } = makeTree();
        root.setChildren(['replacement'], 20);
        expect([b.parent, root.getIndexOf(b), root.getIndexOf(b1), root.getIndexOf(root)])
            .toEqual([undefined, -1, -1, -1]);
        b.setExpanded(true);
        b1.setHeight(100);
        expect([shownItems(root), root.count, root.totalHeight]).toEqual([['replacement'], 1, 20]);
    });
});
