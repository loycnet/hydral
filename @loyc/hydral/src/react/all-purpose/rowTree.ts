import { SumTree, type RowLayout } from './rows.js';

/** A node of a tree whose rows a tree list shows: the node's own row and, while it is expanded,
 *  the rows of its children. Each node keeps, for each of its children, the number and the total
 *  height of the rows that the child shows, so that finding the row at a position or a node by
 *  its row index, expanding or collapsing a node, and changing a row's height each take
 *  O(d log(b + 1)) time in a tree of depth d whose nodes have up to b children, however many rows
 *  the tree has. Setting children also takes time proportional to the old and new child counts.
 *
 *  As a `RowLayout`, a node lays out the rows under it, as shown by a tree list whose root it is
 *  (the root's own row is not shown, whether or not it is expanded). Its item can be whatever the
 *  list shows the contents of, such as a folder. */
export class RowTreeNode<T> implements RowLayout {
    private _parent: RowTreeNode<T> | undefined;
    /** The node's index among its parent's children. */
    private position = -1;
    private _children: RowTreeNode<T>[] = [];
    /** For each child: the number of rows it shows, and their height. */
    private rowSums = new SumTree(0);
    private heightSums = new SumTree(0);
    private _expanded = false;

    /** Makes a node without children. `height` is the height of its own row. */
    constructor(readonly item: T, private _height: number) {}

    get parent(): RowTreeNode<T> | undefined {
        return this._parent;
    }

    get children(): readonly RowTreeNode<T>[] {
        return this._children;
    }

    get expanded(): boolean {
        return this._expanded;
    }

    /** The height of the node's own row. */
    get height(): number {
        return this._height;
    }

    /** The number of rows under this node. */
    get count(): number {
        return this.rowSums.total;
    }

    /** The height of the rows under this node. */
    get totalHeight(): number {
        return this.heightSums.total;
    }

    findRowAt(position: number): number {
        return this.count ? this.descend(position, true).index : -1;
    }

    getRowTop(index: number): number {
        return index < this.count ? this.descend(index, false).top : this.totalHeight;
    }

    getRowHeight(index: number): number {
        return this.getNodeAt(index).height;
    }

    /** Finds the node whose row has the given index among the rows under this node. */
    getNodeAt(index: number): RowTreeNode<T> {
        return this.descend(index, false).node;
    }

    /** Finds the index of a node's row among the rows under this node, or returns -1 if the node is
     *  not under it or is hidden in a collapsed node. */
    getIndexOf(node: RowTreeNode<T>): number {
        let index = 0, n = node;
        while (n !== this) {
            const parent = n._parent;
            if (!parent || parent !== this && !parent._expanded)
                return -1;
            // A child's rows come after its parent's own row, unless the parent is this node
            index += parent.rowSums.sumBefore(n.position) + (parent === this ? 0 : 1);
            n = parent;
        }
        return node === this ? -1 : index;
    }

    /** Replaces the node's children with new nodes, collapsed and without children, for `items`,
     *  whose rows are `height` pixels tall (or `height(item)`). Returns the new nodes. */
    setChildren(items: readonly T[], height: number | ((item: T) => number)): readonly RowTreeNode<T>[] {
        const children = items.map((item, i) => {
            const child = new RowTreeNode(item, typeof height === 'number' ? height : height(item));
            child._parent = this;
            child.position = i;
            return child;
        });
        for (const child of this._children) {
            child._parent = undefined;
            child.position = -1;
        }
        this._children = children;
        this.rowSums = new SumTree(items.length, 1);
        this.heightSums = new SumTree(this._children.map(child => child._height));
        this.updateAncestors();
        return this._children;
    }

    /** Shows or hides the rows of the node's children. */
    setExpanded(expanded: boolean): void {
        if (this._expanded !== expanded) {
            this._expanded = expanded;
            this.updateAncestors();
        }
    }

    /** Sets the height of the node's own row, such as after measuring it. */
    setHeight(height: number): void {
        if (this._height !== height) {
            this._height = height;
            this.updateAncestors();
        }
    }

    /** The rows this node shows: its own and, while it is expanded, those under it. */
    private get shownRows(): number {
        return 1 + (this._expanded ? this.count : 0);
    }

    private get shownHeight(): number {
        return this._height + (this._expanded ? this.totalHeight : 0);
    }

    /** Updates the sums of the ancestors after the rows that this node shows changed. */
    private updateAncestors(): void {
        for (let node: RowTreeNode<T> = this, parent = this._parent; parent; node = parent, parent = parent._parent) {
            parent.rowSums.set(node.position, node.shownRows);
            parent.heightSums.set(node.position, node.shownHeight);
        }
    }

    /** Descends to the row under this node that contains a target, which is a row index or, if
     *  `isPosition`, a position. Returns the row's node, index and position. */
    private descend(target: number, isPosition: boolean): { node: RowTreeNode<T>; index: number; top: number } {
        let parent: RowTreeNode<T> = this, index = 0, top = 0;
        for (;;) {
            const sums = isPosition ? parent.heightSums : parent.rowSums;
            const i = sums.findIndex(target);
            target -= sums.sumBefore(i);
            index += parent.rowSums.sumBefore(i);
            top += parent.heightSums.sumBefore(i);
            const node = parent._children[i];
            const ownSize = isPosition ? node._height : 1;
            if (target < ownSize || !node._expanded || !node.count)
                return { node, index, top };
            [target, index, top, parent] = [target - ownSize, index + 1, top + node._height, node];
        }
    }
}
