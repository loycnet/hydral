import { render } from '@testing-library/react';
import { Children, Fragment, isValidElement, useState, type ReactNode } from 'react';
import { describe, expect, test } from 'vitest';

import { getOptionText } from './lists.js';
import { getNodeText, wrapBareText } from './text.js';

describe('T21 text in ReactNode props', () => {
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
    });

    test('wrapBareText returns children without bare text unchanged', () => {
        const children = [<Icon key="1"/>, null];
        expect(wrapBareText(children, wrapInT)).toBe(children);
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

        function Remember(p: { id: string }) {
            const [initialId] = useState(p.id);
            return <span>{p.id}:{initialId}</span>;
        }
    });

    test('Regression_2026_12_4: option text preserves an explicitly empty label', () => {
        expect(getOptionText({ optionLabel: () => '' }, 'value')).toBe('');
    });
});

function Icon() {
    return null;
}

function wrapInT(text: string): ReactNode {
    return <T>{text}</T>;
}

function T(p: { children: string }) {
    return p.children;
}

/** Describes a fragment's children: `T:<text>` for a T element, else the element type's name. */
function describeNodes(node: ReactNode): string[] {
    const children = isValidElement<{ children: ReactNode[] }>(node) ? node.props.children : [];
    return Children.toArray(children).flatMap(child => isValidElement(child) && child.type === Fragment
        ? describeNodes(child)
        : isValidElement<{ children: string }>(child)
        ? child.type === T ? 'T:' + child.props.children : (child.type as { name: string }).name
        : String(child));
}
