/** @jsxImportSource @loyc/hydral/jsx */
import { initUi, m } from '@loyc/hydral/react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';

import { htmlHead } from './head.js';

describe('T74 HTML head: HTML-like JSX (@loyc/hydral/jsx)', () => {
    beforeAll(() => initUi({ heads: htmlHead }));
    afterEach(cleanup);

    test('tags become widgets that render the same HTML elements, with the widgets\' classes', () => {
        const { container } = render(<div class="note">
            <h2>Title</h2>
            <p>Some <b>bold</b>, <em class="x">emphasized</em><br/>and <m.Span>plain</m.Span> text</p>
        </div>);
        expect(container.innerHTML).toBe('<div class="h-Div note"><h2 class="h-Heading h2">Title</h2>'
            + '<div class="h-Div p">Some <b class="h-Span b">bold</b>, <em class="h-Span em x">emphasized</em><br>'
            + 'and <span class="h-Span">plain</span> text</div></div>');
    });

    test('a table becomes a CSS grid with a column for each cell of its widest row', () => {
        const { container } = render(<table>
            <thead><tr><th>Tank</th><th>Level</th></tr></thead>
            <tbody><tr><td colSpan={2}>Empty</td></tr></tbody>
        </table>);
        const expected = document.createElement('div'); // Preact sets the attributes in another order
        expected.innerHTML = '<div class="h-Grid" style="--h-grid-columns: repeat(2, auto);">'
            + '<div class="h-GridRow"><div class="h-Div th">Tank</div><div class="h-Div th">Level</div></div>'
            + '<div class="h-GridRow"><div class="h-Div" style="grid-column: span 2;">Empty</div></div></div>';
        expect(container).toEqual(expected);
    });

    test('compiles only the supported tags and props', () => {
        // @ts-expect-error: <video> is not a supported tag
        void <video/>;
        // @ts-expect-error: a widget has no href
        expect(() => render(<b href="x">link</b>)).toThrow("<b> has no prop 'href'");
        // @ts-expect-error: <br/> has no children
        expect(() => <br>text</br>).toThrow("<br/> has no prop 'children'");
    });

    test('Regression_2026_12_2: converted tags keep their tag class before className', () => {
        const { container } = render(<b className="i" class="note">bold</b>);
        expect(container.innerHTML).toBe('<b class="h-Span b i note">bold</b>');
    });

    test('Regression_2026_12_3: intrinsic tags accept keys in lists', () => {
        const { container } = render(<div key="list">{[1, 2].map(key =>
            <span key={key}><b key="text">text</b><br key="break"/></span>)}</div>);
        expect(container.querySelectorAll('span')).toHaveLength(2);
    });
});
