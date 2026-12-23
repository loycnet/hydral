// @vitest-environment node
import { c, initUi, m } from '@loyc/hydral/react';
import type { ReactNode } from 'react';
import { beforeAll, describe, expect, test } from 'vitest';

import { renderForTest } from '../host/testing.js';
import { tuiHead } from './head.js';

describe('T98 terminal head: c.Grid and c.GridRow', () => {
    beforeAll(() => initUi({ heads: tuiHead }));

    test('sizes fixed, auto and fr columns as a CSS grid does, in whole characters', async () => {
        expect(await show(<c.Grid columns="50px auto 1fr" style={{ columnGap: 10 }}>
            <c.GridRow><m.Span>a</m.Span><m.Span>bbbb</m.Span><m.Span>c</m.Span></c.GridRow>
            <c.GridRow><m.Span style={{ gridColumn: 'span 2' }}>wide</m.Span><m.Span>d</m.Span></c.GridRow>
        </c.Grid>)).toEqual([
            'a     bbbb c',
            'wide       d',
        ]);
    });

    test('columns that share the width end at whole characters, and fill it', async () => {
        const cell = (text: string) => <c.Div style={{ textAlign: 'right' }}>{text}</c.Div>;
        expect(await show(<c.Grid columns="1fr 1fr 1fr">{cell('a')}{cell('b')}{cell('c')}</c.Grid>))
            .toEqual(['      a     b      c']);
    });

    test('without columns, has as many as its widest GridRow; other cells wrap into rows', async () => {
        expect(await show(<c.Grid>
            <c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span></c.GridRow>
            one<m.Span>two</m.Span>three
        </c.Grid>)).toEqual([
            'a          b',
            'one        two',
            'three',
        ]);
    });

    test('a row\'s padding and border inset its first and last cells, and leave the other columns in place', async () => {
        expect(await show(<c.Grid columns="60px 1fr">
            <c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span></c.GridRow>
            <c.GridRow style={{ paddingLeft: 10, borderLeft: '1px solid #f00' }}>
                <m.Span>c</m.Span><m.Span>d</m.Span>
            </c.GridRow>
            <c.GridRow style={{ paddingLeft: 10 }}><m.Span>e</m.Span><m.Span>f</m.Span></c.GridRow>
        </c.Grid>)).toEqual([
            'a     b',
            '│c    d',
            ' e    f',
        ]);
    });

    test('with rowsOnly, a component\'s GridRows are rows of the Grid, and a pinned cell covers the others', async () => {
        const Rows = () => <>{['a', 'b'].map(text =>
            <c.GridRow key={text}>
                <c.Div style={{ position: 'relative', left: 30, backgroundColor: '#000' }}>{text}</c.Div>
                <m.Span>12345</m.Span>
            </c.GridRow>)}</>;
        expect(await show(<c.Grid columns="30px 1fr" rowsOnly><Rows/></c.Grid>)).toEqual(['   a  45', '   b  45']);
    });

    test('outside a Grid, a GridRow is a row of its children', async () => {
        expect(await show(<c.GridRow><m.Span>a</m.Span><m.Span>b</m.Span></c.GridRow>)).toEqual(['ab']);
    });
});

/** Gets the rows of a terminal 20 characters wide that shows `element`. */
async function show(element: ReactNode): Promise<string[]> {
    const t = await renderForTest(element, { columns: 20, rows: 8 });
    const lines = t.screen().split('\n').map(line => line.trimEnd());
    t.app.exit();
    return lines;
}
