import { Fragment, type Key, type ReactElement } from 'react';
import * as reactJsxDevRuntime from 'react/jsx-dev-runtime';
import * as reactJsxRuntime from 'react/jsx-runtime';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { c, initUi } from '../react/registry.js';
import { jsxDEV as hydralJsxDEV } from './jsx-dev-runtime.js';
import { jsx as hydralJsx, jsxs as hydralJsxs } from './jsx-runtime.js';
import { addTagConversions, convertJsxTagsToWidgets, createElement, type JsxProps, type JsxType } from './index.js';

function Span() { return null; }
function Div() { return null; }
function Heading() { return null; }
function Component() { return null; }

const { jsx, jsxs } = convertJsxTagsToWidgets(reactJsxRuntime);
const { jsxDEV } = convertJsxTagsToWidgets(reactJsxDevRuntime);

beforeEach(() => initUi({ heads: { m: { Span, Heading }, c: { Div }, rendersHtml: false } }));

describe('T72 convertJsxTagsToWidgets', () => {
    test('passes components, Fragment and unknown tags unchanged to the underlying runtime', () => {
        const props = { a: 1 };
        for (const type of [Component, Fragment, 'svg']) {
            const element = jsx(type, props, 'k');
            expect([element.type, element.props, element.key]).toEqual([type, { a: 1 }, 'k']);
        }
    });

    test('makes m.Spans of <span> and HTML text elements, adding the tag before its class', () => {
        expect(getTypeAndProps(jsx('span', { className: 'y' }))).toEqual([Span, { className: 'y' }]);
        expect(getTypeAndProps(jsx('b', { children: 'x' }))).toEqual([Span, { children: 'x', class: 'b' }]);
        expect(getTypeAndProps(jsxs('code', { class: 'x', children: ['a', 'b'] })))
            .toEqual([Span, { class: 'code x', children: ['a', 'b'] }]);
    });

    test('makes c.Divs of <div> and <p>, which has the class p', () => {
        expect(getTypeAndProps(jsx('div', { id: 'd' }))).toEqual([Div, { id: 'd' }]);
        expect(getTypeAndProps(jsx('p', { class: 'x' }))).toEqual([Div, { class: 'p x' }]);
    });

    test('makes m.Headings of <h1>...<h6>', () => {
        expect([1, 2, 3, 4, 5, 6].map(level => getTypeAndProps(jsx('h' + level, {}))))
            .toEqual([1, 2, 3, 4, 5, 6].map(level => [Heading, { level }]));
    });

    test('makes a line break of <br/>: "\\n" in a Fragment, or <br> in heads that render HTML', () => {
        expect(getTypeAndProps(jsx('br', {}, 'k'))).toEqual([Fragment, { children: '\n' }]);
        initUi({ heads: { rendersHtml: true } });
        expect(getTypeAndProps(jsx('br', {}))).toEqual(['br', {}]);
    });

    test('makes a c.Grid of <table>, c.GridRows of <tr>, and c.Divs of <td> and <th>', () => {
        expect(getTypeAndProps(jsx('table', { columns: 'auto 1fr' })))
            .toEqual([c.Grid, { columns: 'auto 1fr', rowsOnly: true }]);
        expect(jsx('tr', {}).type).toBe(c.GridRow);
        expect(getTypeAndProps(jsx('td', { colSpan: 2, style: { color: 'red' } })))
            .toEqual([Div, { style: { color: 'red', gridColumn: 'span 2' } }]);
        expect(getTypeAndProps(jsx('th', {}))).toEqual([Div, { class: 'th' }]);
        expect(['thead', 'tbody', 'tfoot'].map(tag => jsx(tag, {}).type)).toEqual([Fragment, Fragment, Fragment]);
        expect(getWarnings(() => jsxDEV('td', { colSpan: 2, columns: '1fr' }, undefined, false)))
            .toEqual([expect.stringContaining("<td> has no prop 'columns'")]);
        expect(getWarnings(() => jsxDEV('tbody', { id: 'x' }, undefined, false)))
            .toEqual([expect.stringContaining("<tbody> has no prop 'id'")]);
    });

    test('a <div> or <td> with `display: flex` is a row, as in CSS, unless its style gives a direction', () => {
        const getStyle = (tag: string, style: object) => getTypeAndProps(jsx(tag, { style }))[1];
        expect(getStyle('div', { display: 'flex' })).toEqual({ style: { display: 'flex', flexDirection: 'row' } });
        expect(getStyle('td', { display: 'flex', gap: 2 }))
            .toEqual({ style: { display: 'flex', gap: 2, flexDirection: 'row' } });
        for (const style of [{ display: 'flex', flexDirection: 'column' }, { display: 'flex', flexFlow: 'column' }, {}])
            expect(getStyle('div', style)).toEqual({ style });
    });

    test('makes an m.Link of <a>, an m.Image of <img> and an m.ProgressBar of <progress>', () => {
        function Link() { return null; }
        function Image() { return null; }
        function ProgressBar() { return null; }
        initUi({ heads: { m: { Link, Image, ProgressBar } } });
        expect(getTypeAndProps(jsxDEV('a', { href: 'https://x', newTab: true }, undefined, false)))
            .toEqual([Link, { href: 'https://x', newTab: true }]);
        expect(getTypeAndProps(jsxDEV('img', { src: 'a.png', alt: 'A', fit: 'cover' }, undefined, false)))
            .toEqual([Image, { src: 'a.png', alt: 'A', fit: 'cover' }]);
        expect(jsxDEV('progress', { value: 3, max: 4 }, undefined, false).type).toBe(ProgressBar);
        expect(getWarnings(() => jsxDEV('a', { href: 'x', target: '_blank' }, undefined, false)))
            .toEqual([expect.stringContaining("<a> has no prop 'target'")]);
    });

    test('reads the registries when called, so initUi can run after the runtime loads', () => {
        function OtherSpan() { return null; }
        initUi({ heads: { m: { Span: OtherSpan } } });
        expect(jsx('i', {}).type).toBe(OtherSpan);
    });

    test('jsxDEV checks the props of converted tags; jsx and jsxs do not', () => {
        const widgetProps = {
            children: 'x', class: 'c', className: 'n', style: {}, id: 'i', role: 'note', title: 't',
            'aria-label': 'l', onClick() {}, onKeyDown() {},
        };
        expect(getTypeAndProps(jsxDEV('b', { ...widgetProps }, undefined, false))[0]).toBe(Span);
        expect(getWarnings(() => jsxDEV('b', { href: 'x' }, undefined, false)))
            .toEqual([expect.stringContaining("<b> has no prop 'href'")]);
        expect(getWarnings(() => jsxDEV('h2', { level: 3 }, undefined, false)))
            .toEqual([expect.stringContaining("<h2> has no prop 'level'")]);
        expect(getWarnings(() => jsxDEV('br', { id: 'x' }, undefined, false)))
            .toEqual([expect.stringContaining("<br> has no prop 'id'")]);
        expect(getWarnings(() => jsxDEV('b', { href: 'y' }, undefined, false))).toEqual([]); // only once
        expect(jsxDEV('svg', { href: 'x' }, undefined, false).props).toEqual({ href: 'x' });
        expect(jsx('b', { href: 'x' }).props).toEqual({ href: 'x', class: 'b' });
    });

    test('Regression_2026_12_1: jsxDEV accepts keys supplied through a spread', () => {
        const runtime = convertJsxTagsToWidgets({ Fragment, jsxDEV: makeElement });
        expect(runtime.jsxDEV('b', { key: 'k' }, undefined, false).props).toEqual({ key: 'k', class: 'b' });
        expect(runtime.jsxDEV('br', { key: 'k' }, undefined, false).props)
            .toEqual({ key: 'k', children: '\n' });
    });

    test('wraps only the functions that the underlying runtime has, passing on every argument', () => {
        const calls: unknown[][] = [];
        const converted = convertJsxTagsToWidgets({
            Fragment,
            jsxDEV(type, props, key, isStaticChildren, source, self) {
                calls.push([type, props, key, isStaticChildren, source, self]);
                return makeElement(type, props, key);
            },
        });
        expect(Object.keys(converted).sort()).toEqual(['Fragment', 'jsxDEV']);
        const source = { fileName: 'f.tsx', lineNumber: 1 }, self = {};
        converted.jsxDEV?.('em', {}, 'k', true, source, self);
        expect(calls).toEqual([[Span, { class: 'em' }, 'k', true, source, self]]);
    });

    test('Regression_2026_12_4: preserves a non-React runtime\'s result type and props object', () => {
        const runtime = convertJsxTagsToWidgets({ Fragment: 'fragment', jsx: makeNode, jsxs: makeNode });
        const props = { children: 'text' };
        const node = runtime.jsx('b', props, 'k');
        expect(node).toEqual({ component: Span, attributes: { children: 'text', class: 'b' }, key: 'k' });
        expect(node.attributes).toBe(props);
        expect(runtime.jsx('br', {}).component).toBe('fragment');

        function makeNode(component: JsxType, attributes: JsxProps, key?: Key) {
            return { component, attributes, key };
        }
    });
});

describe('T73 the runtime modules and createElement', () => {
    test('jsx-runtime and jsx-dev-runtime convert tags with React', () => {
        expect([hydralJsx('u', {}).type, hydralJsxs('div', { children: [] }).type]).toEqual([Span, Div]);
        expect(hydralJsxDEV('h1', {}, undefined, false).props).toEqual({ level: 1 });
    });

    test('createElement converts tags without changing the props it was given', () => {
        const props: JsxProps = { class: 'x', key: 'k' };
        const element = createElement('strong', props, 'Hi');
        expect([element.type, element.key, element.props]).toEqual([Span, 'k', { class: 'strong x', children: 'Hi' }]);
        expect(props).toEqual({ class: 'x', key: 'k' });
        expect(getTypeAndProps(createElement('br'))).toEqual([Fragment, { children: '\n' }]);
        expect(createElement(Component, null).type).toBe(Component);
    });
});

describe('T80 addTagConversions', () => {
    function Button() { return null; }

    test('converts new tags in every runtime, including those made before, without checking props', () => {
        expect(jsx('button', {}).type).toBe('button');
        addTagConversions({ button: props => {
            delete props.type;
            return Button;
        } });
        expect(getTypeAndProps(jsx('button', { type: 'submit', id: 'b' }))).toEqual([Button, { id: 'b' }]);
        expect(hydralJsx('button', {}).type).toBe(Button);
        const props = { type: 'submit' };
        expect(getTypeAndProps(createElement('button', props, 'Go'))).toEqual([Button, { children: 'Go' }]);
        expect(props).toEqual({ type: 'submit' });
        expect(getWarnings(() => jsxDEV('button', { formAction: 'x' }, undefined, false))).toEqual([]);
    });

    test('a conversion can change the props of a tag and leave the rest to the previous conversion', () => {
        addTagConversions({ td: (props, convert) => {
            if (props.hidden)
                props.style = { ...props.style, display: 'none' };
            delete props.hidden;
            return convert(props);
        } });
        addTagConversions({ td: (props, convert) => convert({ ...props }) === Div ? Component : 'td' });
        addTagConversions({ td: (props, convert) => {
            props.class = 'cell';
            return convert(props);
        } });
        expect(getTypeAndProps(jsx('td', {}))).toEqual([Component, { class: 'cell' }]);
        addTagConversions({ th: (props, convert) => {
            props.style = { ...props.style, color: 'red' };
            return convert(props);
        }, video: (_, convert) => convert({}), br: (props, convert) => convert(props) });
        expect(getTypeAndProps(jsx('th', { colSpan: 2 })))
            .toEqual([Div, { class: 'th', style: { color: 'red', gridColumn: 'span 2' } }]);
        expect(jsx('video', {}).type).toBe('video');
        expect(convertJsxTagsToWidgets({ Fragment: 'fragment', jsx: makeElement, jsxs: makeElement }).jsx('br', {}).type)
            .toBe('fragment');
    });
});

function getTypeAndProps(element: ReactElement): unknown[] {
    return [element.type, element.props];
}

function makeElement(type: JsxType, props: JsxProps, key: Key | undefined): ReactElement {
    return { type, props, key: key === undefined ? null : String(key) };
}

function getWarnings(action: () => void): string[] {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
        action();
        return warn.mock.calls.map(([message]) => String(message));
    } finally {
        warn.mockRestore();
    }
}
