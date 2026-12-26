import React, { type ReactElement } from 'react';
import * as reactJsxDevRuntime from 'react/jsx-dev-runtime';
import * as reactJsxRuntime from 'react/jsx-runtime';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { initUi, isHtmlHead } from '../react/framework/registry.js';
import {
    convertCreateElementTags, convertJsxTagsToWidgets, createElement, replaceElementCreation,
} from './index.js';

function Span() { return null; }
function Component() { return null; }

// These objects are what CommonJS consumers read (see getModuleObjects).
const jsxRuntime = getModuleObject(reactJsxRuntime), jsxDevRuntime = getModuleObject(reactJsxDevRuntime);
const originals = [React.createElement, jsxRuntime.jsx, jsxRuntime.jsxs, jsxDevRuntime.jsxDEV];

describe('T76 initUi({ globallyReplaceElementCreation })', () => {
    beforeEach(() => initUi({ heads: { m: { Span }, rendersHtml: false } }));
    afterEach(() => initUi({ globallyReplaceElementCreation: false }));

    test('converts the tags of every element creation function of React, until turned off', () => {
        initUi({ globallyReplaceElementCreation: replaceElementCreation });
        initUi({ globallyReplaceElementCreation: replaceElementCreation });
        const elements = [
            React.createElement('b', { href: 'x' }, 'text'), jsxRuntime.jsx('b', { href: 'x' }),
            jsxRuntime.jsxs('b', { children: [] }), jsxDevRuntime.jsxDEV('b', { href: 'x' }, undefined, false),
        ];
        expect(elements.map(getTypeAndClass)).toEqual(elements.map(() => [Span, 'b']));
        expect(React.createElement(Component).type).toBe(Component);
        expect(jsxRuntime.jsx('svg', {}).type).toBe('svg');

        initUi({ globallyReplaceElementCreation: false });
        expect([React.createElement, jsxRuntime.jsx, jsxRuntime.jsxs, jsxDevRuntime.jsxDEV]).toEqual(originals);
        expect(React.createElement('b').type).toBe('b');
    });

    test('throws, leaving React alone, if the head renders HTML', () => {
        expect(() => initUi({ heads: { rendersHtml: true }, globallyReplaceElementCreation: replaceElementCreation }))
            .toThrow('only for heads that do not render HTML');
        expect(React.createElement('b').type).toBe('b');
        expect(isHtmlHead()).toBe(false);
    });

    test('Regression_2026_12_5: rejects an HTML head while replacement stays enabled', () => {
        initUi({ globallyReplaceElementCreation: replaceElementCreation });
        expect(() => initUi({ heads: { rendersHtml: true } }))
            .toThrow('only for heads that do not render HTML');
        expect(isHtmlHead()).toBe(false);
        expect(React.createElement('b').type).toBe(Span);
        initUi({ heads: { rendersHtml: true }, globallyReplaceElementCreation: false });
        expect(isHtmlHead()).toBe(true);
        expect(React.createElement('b').type).toBe('b');
    });

    test('Regression_2026_12_6: rolls back each partial patch and explains read-only exports', () => {
        for (const [module, name] of [
            [React, 'createElement'], [jsxRuntime, 'jsx'], [jsxRuntime, 'jsxs'], [jsxDevRuntime, 'jsxDEV'],
        ] as const) {
            const descriptor = Object.getOwnPropertyDescriptor(module, name)!;
            Object.defineProperty(module, name, { ...descriptor, writable: false });
            try {
                expect(() => initUi({ globallyReplaceElementCreation: replaceElementCreation }))
                    .toThrow('globallyReplaceElementCreation cannot change React\'s exports');
                expect([React.createElement, jsxRuntime.jsx, jsxRuntime.jsxs, jsxDevRuntime.jsxDEV])
                    .toEqual(originals);
            } finally {
                Object.defineProperty(module, name, descriptor);
            }
        }
        initUi({ globallyReplaceElementCreation: replaceElementCreation });
        expect(React.createElement('b').type).toBe(Span);
    });

    test('converts once when the Hydral runtimes wrap the replaced functions', () => {
        initUi({ globallyReplaceElementCreation: replaceElementCreation });
        const runtime = convertJsxTagsToWidgets(jsxRuntime), devRuntime = convertJsxTagsToWidgets(jsxDevRuntime);
        const create = convertCreateElementTags(React.createElement);
        expect([
            runtime.jsx('b', {}), runtime.jsxs('b', {}), devRuntime.jsxDEV('b', {}, undefined, false),
            create('b'), createElement('b'),
        ].map(getTypeAndClass)).toEqual(Array.from({ length: 5 }, () => [Span, 'b']));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        devRuntime.jsxDEV('b', { href: 'x' }, undefined, false);
        expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("<b> has no prop 'href'"));
        warn.mockRestore();
        initUi({ globallyReplaceElementCreation: false });
        initUi({ globallyReplaceElementCreation: replaceElementCreation });
        expect(getTypeAndClass(React.createElement('b'))).toEqual([Span, 'b']);
    });
});

function getTypeAndClass(element: ReactElement): unknown[] {
    return [element.type, (element.props as { class?: string }).class];
}

function getModuleObject<T extends object>(namespace: T): T {
    return (namespace as T & { default?: T }).default ?? namespace;
}
