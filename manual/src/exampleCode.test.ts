import { describe, expect, test } from 'vitest';

import { defaultImport, expandExample, findComponentName, findExamples } from './exampleCode';

describe('expandExample', () => {
    test('wraps an expression in a component named after its first widget', () => {
        expect(expandExample('<e.CheckBox label="A" value={a}/>'))
            .toBe(`${defaultImport}\n\nfunction CheckBoxExample() {\n    return <e.CheckBox label="A" value={a}/>;\n}\n`);
        expect(expandExample('<c.FlexRow>\n    Hi\n</c.FlexRow>')).toContain(
            'function FlexRowExample() {\n    return (\n        <c.FlexRow>\n            Hi\n        </c.FlexRow>\n    );\n}');
    });

    test('names the component after the widget that the example documents, if given', () => {
        expect(expandExample('<c.FlexCol><e.A/></c.FlexCol>', 'A')).toContain('function AExample() {');
        expect(findExamples('```tsx demo\n<c.FlexCol><e.A/></c.FlexCol>\n```\n', 'A')[0].code)
            .toContain('function AExample() {');
    });

    test('recognizes an expression after comments', () => {
        expect(expandExample('/* Note */ <e.A/>')).toContain('    return /* Note */ <e.A/>;');
        expect(expandExample('// Note\n<e.A/>')).toContain('    return (\n        // Note\n        <e.A/>\n    );');
    });

    test('wraps statements, and puts their imports after the default one', () => {
        expect(expandExample(`import { Unit } from '@loyc/hydral';\n\nconst x = 1;\nreturn <e.Slider value={x}/>;`)).toBe(
            `${defaultImport}\nimport { Unit } from '@loyc/hydral';\n\n`
            + 'function SliderExample() {\n    const x = 1;\n    return <e.Slider value={x}/>;\n}\n');
    });

    test('removes the indentation that all lines have', () => {
        expect(expandExample(' <c.Div>\n     Hi\n\n </c.Div>\n ')).toBe(expandExample('<c.Div>\n    Hi\n\n</c.Div>'));
        expect(expandExample('')).toContain('function Example()');
    });

    test('leaves a complete module as it is', () => {
        const code = expandExample(`import { Unit } from '@loyc/hydral';\nreturn <e.A/>;`);
        expect(expandExample(code)).toBe(code);
        const withRuntime = '/** @jsxImportSource @loyc/hydral/jsx */\n\nfunction A() {\n    return <b>Hi</b>;\n}\n';
        expect(expandExample(withRuntime)).toBe(withRuntime);
    });

    test('keeps a component, with the code around it', () => {
        const code = 'const x = 1;\n\nfunction Demo() {\n    return <m.Span>{x}</m.Span>;\n}';
        expect(expandExample(code)).toBe(`${defaultImport}\n\n${code}\n`);
        expect(findComponentName('function A() {}\nexport default function B() {}\nfunction help() {}')).toBe('B');
    });
});

test('findExamples finds only demo fences, in doc comments and in Markdown', () => {
    const comment = ['    /** A box.', '     *  @example', '     *  ```tsx demo', '     *  const x = 1;', '     *',
                     '     *  return <e.A/>;', '     *  ```', '     *  ```tsx', '     *  <no/>', '     *  ``` */'].join('\n');
    expect(findExamples(comment)).toEqual([{ code: expandExample('const x = 1;\n\nreturn <e.A/>;'), line: 3 }]);
    expect(findExamples(comment.replaceAll('\n', '\r\n'))).toEqual(findExamples(comment));
    const withFence = 'return <e.A text={"```"}/>;\n// ``` here\n';
    expect(findExamples('```tsx demo\n' + withFence + '```\n')).toEqual([{ code: expandExample(withFence), line: 1 }]);
    expect(findExamples('Text\n```tsx demo height=300\n<e.B/>\n```\n\n```tsx demo\n<e.C/>\n```\n'))
        .toEqual([{ code: expandExample('<e.B/>'), line: 2 }, { code: expandExample('<e.C/>'), line: 6 }]);
});
