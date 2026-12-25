// The format of live examples, which are fenced code blocks marked `tsx demo` in doc comments and in
// the manual's pages. An example can be as short as `<e.CheckBox label="Alarms" value={...}/>`;
// `expandExample` adds the rest of the module that the reader sees, edits and runs.

/** The import that every example starts with. */
export const defaultImport = `import { c, e, m, useHeldState } from '@loyc/hydral/react';`;

/** Matches the comment that chooses a module's JSX runtime, and captures the runtime's folder. */
export const jsxImportSource = /^\s*\/\*\* @jsxImportSource (\S+) \*\//;

/** Turns an example into a complete module: puts `defaultImport` before its own imports, and wraps
 *  its code in a component unless it has one already. The code is a JSX expression, or statements
 *  that end with `return`. A complete module stays as it is, as does one that chooses its JSX
 *  runtime, in a comment that must come before the imports. The component is named after `widget`,
 *  the name of the widget that the example documents, or else after its first widget. */
export function expandExample(example: string, widget = findFirstWidget(example)): string {
    if (jsxImportSource.test(example))
        return example;
    const [, imports, code] = /^((?:\s*import\b[^;]*;)*)\s*([\s\S]*?)\s*$/.exec(removeIndent(example))!;
    const isJsx = /^(\/\*[\s\S]*?\*\/\s*|\/\/.*\s*)*</.test(code);
    const body = isJsx ? wrapInReturn(code) : code;
    const component = findComponentName(code) ? code
        : `function ${widget}Example() {\n${indent(body, 4)}\n}`;
    const allImports = imports.includes(defaultImport) ? imports.trim() : `${defaultImport}\n${imports.trim()}`.trim();
    return `${allImports}\n\n${component}\n`;
}

/** Gets the name of the component that a module shows: the last top-level function whose name
 *  starts with a capital letter. */
export function findComponentName(code: string): string | undefined {
    return [...code.matchAll(/^(?:export )?(?:default )?function ([A-Z]\w*)/gm)].pop()?.[1];
}

/** An example found in a source file. */
export interface FoundExample {
    /** Its module (see `expandExample`). */
    code: string;
    /** The line where its fence starts, counted from 1. */
    line: number;
}

/** Finds the examples in a TypeScript or Markdown file, or in the doc comment of `widget`. */
export function findExamples(text: string, widget?: string): FoundExample[] {
    // The closing fence can end a comment; ``` within the code does not end the example
    const fence = /^([ \t]*(?:\*[ \t]*)?)```tsx demo\b.*\r?\n([\s\S]*?)^[ \t]*(?:\*[ \t]*)?```[ \t]*(?:\*\/)?\s*?$/gm;
    return [...text.matchAll(fence)].map(({ index, 1: prefix, 2: body }) => {
        const line = text.slice(0, index).split('\n').length;
        // Within a comment, each line starts with ` *  ` (or ` *`, if it is empty)
        const lines = body.split(/\r?\n/).map(l => prefix.trim() ? l.slice(Math.min(prefix.length, l.length)) : l);
        return { code: expandExample(lines.join('\n'), widget), line };
    });
}

/** Gets the name of the first widget in an example: `NumberBox` for `<e.NumberBox`. */
function findFirstWidget(code: string): string {
    return /<[a-z]\.(\w+)/.exec(code)?.[1] ?? '';
}

function wrapInReturn(jsx: string): string {
    return jsx.includes('\n') ? `return (\n${indent(jsx, 4)}\n);` : `return ${jsx};`;
}

/** Removes the spaces that all lines start with: TypeDoc leaves one of the two after ` * `. */
function removeIndent(code: string): string {
    const width = Math.min(99, ...[...code.matchAll(/^ *(?=\S)/gm)].map(match => match[0].length));
    return code.replace(new RegExp(`^ {0,${width}}`, 'gm'), '');
}

function indent(code: string, spaces: number): string {
    return code.replace(/^(?=.)/gm, ' '.repeat(spaces));
}
