import { cleanup, render } from '@testing-library/react';
import { Children, Fragment, isValidElement, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { getOptionText } from '../logic/lists.js';
import { getNodeText, wrapBareText } from './text.js';

describe('T51 text in ReactNode props', () => {
    afterEach(cleanup);

    test('getNodeText joins the text of strings, numbers, elements and fragments', () => {
        expect(getNodeText(<>Volume <i>(bbl)</i> {2}</>)).toBe('Volume (bbl) 2');
        expect(getNodeText(['a', null, false, <b key="b">b</b>])).toBe('ab');
        expect(getNodeText(<Icon/>)).toBe('');
        expect(getNodeText(undefined)).toBe('');
    });

    test('wrapBareText wraps runs of bare text, including text in fragments, and keeps elements', () => {
        const icon = <Icon/>;
        const wrapped = wrapBareText(['Hi ', 3, <Fragment key="f">!{icon}</Fragment>, ' bye', true], wrapInT);
        expect(describeNodes(wrapped)).toEqual(['T:Hi 3', 'T:!', 'Icon', 'T: bye']);
        // Unkeyed fragments need no boundaries, so their text joins the text around them
        expect(describeNodes(wrapBareText(['Hi ', <>{3}!</>, icon], wrapInT))).toEqual(['T:Hi 3!', 'Icon']);
    });

    test('wrapBareText with isInline puts runs of text and inline elements in one wrapper', () => {
        const icon = <Icon/>, isB = (element: ReactElement) => element.type === B;
        const children = ['a ', <B key="1">bold</B>, ' c', icon, <B key="2">x</B>, <B key="3">y</B>];
        expect(describeNodes(wrapBareText(children, wrapInT, isB))).toEqual(['T:a |B| c', 'Icon', 'T:B|B']);
        // A lone inline element needs no wrapper
        const lone = [icon, <B key="1">x</B>];
        expect(wrapBareText(lone, wrapInT, isB)).toBe(lone);
    });

    test('wrapBareText returns children without bare text unchanged', () => {
        const children = [<Icon key="1"/>, null];
        expect(wrapBareText(children, wrapInT)).toBe(children);
    });

    test('Regression_2026_12_17: inline fragments and arrays stay in the surrounding text run', () => {
        const isB = (element: ReactElement) => element.type === B;
        for (const inline of [<><B>bold</B><B>small</B></>,
                              <Fragment key="f"><B>bold</B><B>small</B></Fragment>,
                              [<B key="b">bold</B>, <B key="s">small</B>]]) {
            const wrappers = vi.fn(wrapInT);
            const children = ['before ', inline, ' after'];
            wrapBareText(children, wrappers, isB);
            expect(wrappers).toHaveBeenCalledTimes(1);
            expect(getNodeText(wrappers.mock.calls[0][0])).toBe('before boldsmall after');
            wrappers.mockClear();
            wrapBareText([inline], wrappers, isB);
            expect(wrappers).toHaveBeenCalledTimes(1);
            expect(getNodeText(wrappers.mock.calls[0][0])).toBe('boldsmall');
        }
    });

    test('Regression_2026_12_18: inline runs preserve fragment key scopes and state on reorder', () => {
        const isInline = (element: ReactElement) => element.type === Remember;
        const a = <Fragment key="a"><Remember key="same" id="a"/></Fragment>;
        const b = <Fragment key="b"><Remember key="same" id="b"/></Fragment>;
        const view = render(wrapBareText(['before ', a, b, ' after'], wrapInT, isInline));
        view.rerender(wrapBareText(['before ', b, a, ' after'], wrapInT, isInline));
        expect(view.getByText('a:a')).toBeTruthy();
        expect(view.getByText('b:b')).toBeTruthy();
    });

    test('Regression_2026_12_19: children keep their positions when an earlier child comes and goes', () => {
        const view = render(<Wrapped><Icon/>Label<Remember id="a"/></Wrapped>);
        view.rerender(<Wrapped>{null}Label<Remember id="b"/></Wrapped>);
        expect(view.getByText('b:a')).toBeTruthy();

        function Wrapped(p: { children: ReactNode }) {
            return wrapBareText(p.children, wrapInT);
        }
    });

    test('Regression_2026_12_1: text helpers traverse iterable children', () => {
        const children = new Set<ReactNode>(['Hello ', <Fragment key="f">world</Fragment>]);
        expect(getNodeText(children)).toBe('Hello world');
        expect(describeNodes(wrapBareText(children, wrapInT))).toEqual(['T:Hello ', 'T:world']);
    });

    test('Regression_2026_12_2: keyed fragments keep component state when reordered', () => {
        const a = <Fragment key="a">a<Remember id="a"/></Fragment>;
        const b = <Fragment key="b">b<Remember id="b"/></Fragment>;
        const view = render(wrapBareText([a, b], wrapInT));
        view.rerender(wrapBareText([b, a], wrapInT));
        expect(view.getByText('a:a')).toBeTruthy();
        expect(view.getByText('b:b')).toBeTruthy();
    });

    test('Regression_2026_12_4: option text preserves an explicitly empty label', () => {
        expect(getOptionText({ getLabel: () => '' }, 'value')).toBe('');
    });

    test('Regression_2026_12_14: unkeyed fragments keep separate scopes for keyed components', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const b = <><Remember key="same" id="b"/></>;
            const view = render(wrapBareText([<><Remember key="same" id="a"/></>, b, 'text'], wrapInT));
            view.rerender(wrapBareText([<></>, b, 'text'], wrapInT));
            expect(view.getByText('b:b')).toBeTruthy();
            expect(error).not.toHaveBeenCalled();
        } finally {
            error.mockRestore();
        }
    });
});

function Icon() {
    return null;
}

/** Shows its `id` and the `id` it had when it mounted. */
function Remember(p: { id: string }) {
    const [initialId] = useState(p.id);
    return <span>{p.id}:{initialId}</span>;
}

function B(p: { children: ReactNode }) {
    return p.children;
}

function wrapInT(run: ReactNode): ReactNode {
    return <T>{run}</T>;
}

function T(p: { children: ReactNode }) {
    return p.children;
}

/** Describes a fragment's children: `T:<text>` for a T element, else the element type's name. */
function describeNodes(node: ReactNode): string[] {
    const children = isValidElement<{ children: ReactNode[] }>(node) ? node.props.children : [];
    return Children.toArray(children).flatMap(child => isValidElement(child) && child.type === Fragment
        ? describeNodes(child)
        : isValidElement<{ children: ReactNode }>(child)
        ? child.type === T ? 'T:' + describeRun(child.props.children) : (child.type as { name: string }).name
        : String(child));
}

function describeRun(run: ReactNode): string {
    return typeof run === 'string' ? run : describeNodes(run).join('|');
}
