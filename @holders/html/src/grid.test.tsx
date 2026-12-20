import { c, initUi, m } from '@holders/core/react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { htmlHead } from './head.js';

describe('T79 HTML head: c.Grid and c.GridRow', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(cleanup);

    test('a Grid is a CSS grid whose fr columns cannot grow past the grid for their content', () => {
        const { container } = render(<>
            <c.Grid columns="100px 1fr"><m.Span>a</m.Span><m.Span style={{ gridColumn: 'span 2' }}>b</m.Span></c.Grid>
            <c.Grid style={{ gridTemplateColumns: 'repeat(2, 2fr)', columnGap: 4 }}/>
        </>);
        const [first, second] = [...container.children].map(child => child as HTMLElement);
        expect(first.className).toBe('h-Grid');
        expect(first.style.gridTemplateColumns).toBe('100px minmax(0px, 1fr)');
        expect((first.lastElementChild as HTMLElement).style.gridColumn).toBe('span 2');
        expect(second.style.gridTemplateColumns).toBe('repeat(2, minmax(0px, 2fr))');
    });

    test('without columns, a Grid has as many auto columns as its widest GridRow has', () => {
        const { container } = render(<c.Grid>
            <c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span></c.GridRow>
            <c.GridRow class="x"><m.Span style={{ gridColumn: 'span 2' }}>c</m.Span><m.Span>d</m.Span></c.GridRow>
        </c.Grid>);
        const grid = container.firstElementChild as HTMLElement;
        expect(grid.style.getPropertyValue('--h-grid-columns')).toBe('repeat(3, auto)');
        expect([...grid.children].map(row => row.className)).toEqual(['h-GridRow', 'h-GridRow x']);
    });

    test('rows are subgrids that span the grid, and fr compiles to minmax(0, fr) in style sheets', () => {
        render(<c.Grid style={{ '&:hover': { gridTemplateColumns: '1fr auto' } }}><c.GridRow/></c.Grid>);
        const css = document.getElementById('holders-sheets')!.textContent!;
        expect(css).toMatch(/\.h-GridRow \{[^}]*grid-column: 1 \/ -1;[^}]*grid-template-columns: subgrid;/);
        expect(document.head.textContent).toContain('grid-template-columns: minmax(0, 1fr) auto');
    });

    test('Regression_2026_12_7: nested Grids do not inherit an inferred column count', () => {
        const { container } = render(<c.Grid>
            <c.GridRow><c.Grid id="inner">cell</c.Grid><m.Span>second</m.Span></c.GridRow>
        </c.Grid>);
        const inner = container.querySelector<HTMLElement>('#inner')!;
        expect(inner.style.getPropertyValue('--h-grid-columns')).toBe('repeat(1, auto)');
    });
});
