/// <reference lib="dom" />
import { c, initUi, m } from '@loyc/hydral/react';
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

import { nativeHead } from './head.js';

describe('T81 React Native head: c.Grid and c.GridRow', () => {
    // jsdom lays nothing out, so the grid's content is 300px wide and text 10px per character
    const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
    beforeAll(() => {
        initUi({ heads: nativeHead });
        measure.mockImplementation(function (this: HTMLElement) {
            return new DOMRect(0, 0, this.parentElement?.id === 'grid' ? 300 : (this.textContent ?? '').length * 10);
        });
    });
    afterEach(cleanup);
    afterAll(() => measure.mockRestore());

    test('sizes fixed, auto and fr columns as a CSS grid does', () => {
        render(<c.Grid id="grid" columns="100px auto 1fr">
            <c.GridRow><m.Span>a</m.Span><m.Span>bbbb</m.Span><m.Span>c</m.Span></c.GridRow>
        </c.Grid>);
        expect(['a', 'bbbb', 'c'].map(getCellWidth)).toEqual([100, 40, 160]);
    });

    test('without columns, auto columns fit their content and share the leftover; spans join columns', () => {
        render(<c.Grid id="grid" style={{ columnGap: 10 }}>
            <c.GridRow style={{ paddingLeft: 5 }}><m.Span>a</m.Span><m.Span>bbbb</m.Span></c.GridRow>
            <c.GridRow><m.Span style={{ gridColumn: 'span 2' }}>wide</m.Span></c.GridRow>
        </c.Grid>);
        // Content plus padding takes 15 and 40px; the remaining 235px is shared equally
        expect(['a', 'bbbb', 'wide'].map(getCellWidth)).toEqual([127.5, 157.5, 300]);
    });

    test('cells outside GridRows wrap into rows; adjacent text is one cell, in a Text', () => {
        const error = vi.spyOn(console, 'error');
        render(<c.Grid id="grid" columns="1fr 1fr">one{'two'}<m.Span>three</m.Span>four</c.Grid>);
        expect(['onetwo', 'three', 'four'].map(getCellWidth)).toEqual([150, 150, 150]);
        expect(screen.getByText('four').parentElement!.parentElement)
            .not.toBe(screen.getByText('onetwo').parentElement!.parentElement);
        expect(error).not.toHaveBeenCalled();
    });

    test('a cell that spans auto columns widens them by what they lack', () => {
        render(<c.Grid id="grid" columns="auto auto 1fr">
            <c.GridRow><m.Span style={{ gridColumn: 'span 2' }}>header text</m.Span><m.Span>x</m.Span></c.GridRow>
            <c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span><m.Span>y</m.Span></c.GridRow>
        </c.Grid>);
        // "header text" is 110px: "a" and "b" (10px each) lack 90px, so each column gets 45 more
        expect(['header text', 'a', 'b', 'y'].map(getCellWidth)).toEqual([110, 55, 55, 190]);
    });

    test('Regression_2026_12_1: GridRows inherit the Grid style and match child selectors', () => {
        render(<c.Grid id="grid" columns="1fr" style={{ fontSize: 25, '& > GridRow': { color: '#f00' } }}>
            <c.GridRow><m.Span>styled</m.Span></c.GridRow>
        </c.Grid>);
        const style = getComputedStyle(screen.getByText('styled'));
        expect(style.fontSize).toBe('25px');
        expect(style.color).toBe('rgb(255, 0, 0)');
    });

    test('Regression_2026_12_2: keyed GridRows preserve cells when reordered', () => {
        let mounts = 0;
        function Cell() {
            const [value] = useState(() => ++mounts);
            return <m.Span>{value}</m.Span>;
        }
        const rows = ['a', 'b'].map(key => <c.GridRow key={key}><Cell/></c.GridRow>);
        const { rerender } = render(<c.Grid id="grid" columns="1fr">{rows}</c.Grid>);
        rerender(<c.Grid id="grid" columns="1fr">{[...rows].reverse()}</c.Grid>);
        expect(mounts).toBe(2);
    });

    test('Regression_2026_12_3: StrictMode preserves measured widths and remeasures changed content', () => {
        const { rerender } = render(<StrictMode><c.Grid id="grid" columns="auto 1fr">
            <c.GridRow><m.Span>abc</m.Span><m.Span>rest</m.Span></c.GridRow>
        </c.Grid></StrictMode>);
        expect(getCellWidth('abc')).toBe(30);
        rerender(<StrictMode><c.Grid id="grid" columns="auto 1fr">
            <c.GridRow><m.Span>abcdef</m.Span><m.Span>rest</m.Span></c.GridRow>
        </c.Grid></StrictMode>);
        expect(getCellWidth('abcdef')).toBe(60);
        expect(getCellWidth('rest')).toBe(240);
    });

    test('Regression_2026_12_8: GridRow aligns cells vertically within each row', () => {
        render(<c.Grid id="grid" columns="1fr 1fr">
            <c.GridRow style={{ alignItems: 'center' }}><m.Span>short</m.Span><m.Span>tall</m.Span></c.GridRow>
        </c.Grid>);
        const row = screen.getByText('short').parentElement!.parentElement!;
        expect(getComputedStyle(row).alignItems).toBe('center');
        expect(getComputedStyle(row.parentElement!).alignItems).toBe('stretch');
    });

    test('Regression_2026_12_9: row padding and borders contribute to auto column widths', () => {
        render(<c.Grid id="grid" columns="auto 1fr">
            <c.GridRow style={{ paddingLeft: 5, borderLeft: '2px solid black' }}>
                <m.Span>abc</m.Span><m.Span>rest</m.Span>
            </c.GridRow>
        </c.Grid>);
        expect(getCellWidth('abc')).toBe(30);
        expect(getCellWidth('rest')).toBe(263);
    });

    test('with rowsOnly, a component\'s GridRows are rows of the Grid, whose earlier cells cover later ones', () => {
        const Rows = () => <><c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span></c.GridRow></>;
        render(<c.Grid id="grid" columns="100px 1fr" rowsOnly><Rows/></c.Grid>);
        expect(['a', 'b'].map(getCellWidth)).toEqual([100, 200]);
        // The row is not in a cell itself: it stretches across the Grid
        const cell = screen.getByText('a').parentElement!, row = cell.parentElement!.parentElement!;
        expect(row.parentElement!.parentElement!.id).toBe('grid');
        const [a, b] = ['a', 'b'].map(text => getComputedStyle(screen.getByText(text).parentElement!).zIndex);
        expect(Number(a)).toBeGreaterThan(Number(b));
    });
});

function getCellWidth(text: string): number {
    return parseFloat(getComputedStyle(screen.getByText(text).parentElement!).width);
}
