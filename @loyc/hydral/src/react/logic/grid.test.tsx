import { beforeAll, describe, expect, test } from 'vitest';

import { countGridColumns, getGridChildren, placeGridCells, splitGridChildren } from './grid.js';
import { c, initUi } from '../framework/registry.js';

function GridRow() { return null; }
function Cell(_: { style?: { gridColumn?: string }; colSpan?: number }) { return null; }

describe('T80 placing the cells of a grid', () => {
    beforeAll(() => initUi({ heads: { c: { GridRow } } }));

    test('splitGridChildren separates GridRows from runs of cells, flattening fragments and joining text', () => {
        const groups = splitGridChildren(<>a{null}<>b</><Cell/><c.GridRow/>{['c', false, 'd']}</>);
        expect(groups.map(group => Array.isArray(group) ? group.length : 'row')).toEqual([2, 'row', 1]);
        expect(groups[2]).toEqual(['cd']);
    });

    test('placeGridCells starts a new row when a cell\'s span does not fit', () => {
        const nodes = getGridChildren(<>
            a<Cell style={{ gridColumn: 'span 2' }}/>b<Cell style={{ gridColumn: 'span 9' }}/>
        </>);
        expect(placeGridCells(nodes, 3).map(row => row.map(({ column, span }) => [column, span])))
            .toEqual([[[0, 1], [1, 2]], [[0, 1]], [[0, 3]]]);
    });

    test('a cell that is a component can give its span as `colSpan`, as those of table libraries do', () => {
        const nodes = getGridChildren(<><Cell colSpan={2}/><Cell colSpan={undefined}/></>);
        expect(placeGridCells(nodes, 3)[0].map(({ column, span }) => [column, span])).toEqual([[0, 2], [2, 1]]);
    });

    test('countGridColumns counts the columns of the widest GridRow', () => {
        expect(countGridColumns(<>
            <c.GridRow>a b</c.GridRow>
            <c.GridRow><Cell style={{ gridColumn: 'span 2' }}/>{'x'}<Cell/></c.GridRow>
            loose
        </>)).toBe(4);
        expect(countGridColumns(<>a b</>)).toBe(0);
    });
});
