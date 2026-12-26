// @vitest-environment node
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { expect, test } from 'vitest';

// The folders of each package's src are levels: a module may import from its own folder and from
// folders whose names sort before its own, but not from folders that sort after it, nor from the
// modules of a folder that holds its own (those are the higher levels, such as index.ts). Folders
// are compared at the first segment where the two paths differ. Tests may import from anywhere.
test('modules import only from their own folder and from folders that sort before it', () => {
    const packagesFolder = fileURLToPath(new URL('../@loyc/', import.meta.url));
    const violations: string[] = [];
    for (const packageName of readdirSync(packagesFolder)) {
        const src = join(packagesFolder, packageName, 'src');
        if (existsSync(src)) {
            for (const file of findModules(src, '')) {
                for (const target of findRelativeImports(readFileSync(join(src, file), 'utf8'), file, src)) {
                    if (!isImportAllowed(file, target))
                        violations.push(`${packageName}/src/${file} imports ${target}`);
                }
            }
        }
    }
    expect(violations).toEqual([]);
});

test('Regression_2026_12_2 finds relative imports in either quote style and ignores comments', () => {
    const code = `
        import '../first.js';
        export * from "../second.js";
        import("../third.js");
        type T = import("../fourth.js").T;
        declare module "../fifth.js" {}
        // import '../ignored.js';
        const text = "from '../alsoIgnored.js'";
    `;
    expect(findRelativeImports(code, 'hooks/example.ts', '')).toEqual([
        'first.js', 'second.js', 'third.js', 'fourth.js', 'fifth.js',
    ]);
});

test('Regression_2026_12_3 compares a directory import as its index module', () => {
    const src = fileURLToPath(new URL('../@loyc/hydral/src/', import.meta.url));
    const [target] = findRelativeImports('import "../css";', 'react/example.ts', src);
    expect(target).toBe('css/index.ts');
    expect(isImportAllowed('react/example.ts', target)).toBe(true);
    const [parent] = findRelativeImports('import "..";', 'react/logic/example.ts', src);
    expect(isImportAllowed('react/logic/example.ts', parent)).toBe(false);
});

test.each([
    ['react/logic/example.ts', 'react/logic/other.ts', true],
    ['react/logic/example.ts', 'react/contracts/svg.ts', true],
    ['react/logic/example.ts', 'css/index.ts', true],
    ['react/logic/example.ts', 'react/widgets/icon.tsx', false],
    ['react/logic/example.ts', 'react/index.ts', false],
    ['react/logic/example.ts', 'index.ts', false],
])('folder order: %s importing %s is allowed: %s', (from, to, allowed) => {
    expect(isImportAllowed(from, to)).toBe(allowed);
});

/** Whether the module `from` may import `to` (both relative to src, with `/`). */
function isImportAllowed(from: string, to: string): boolean {
    const fromFolders = from.split('/').slice(0, -1), toParts = to.split('/');
    for (let i = 0; i < fromFolders.length; i++) {
        if (i === toParts.length - 1)
            return false; // a module of a folder that holds `from`
        if (fromFolders[i] !== toParts[i])
            return toParts[i] < fromFolders[i];
    }
    return true;
}

/** Finds the modules (not tests) in `folder`, as paths relative to the package's src. */
function* findModules(src: string, folder: string): Generator<string> {
    for (const entry of readdirSync(join(src, folder), { withFileTypes: true })) {
        const path = folder ? `${folder}/${entry.name}` : entry.name;
        if (entry.isDirectory())
            yield* findModules(src, path);
        else if (/\.tsx?$/.test(entry.name) && !/\.test(\.types)?\.tsx?$|\.d\.ts$/.test(entry.name))
            yield path;
    }
}

/** Finds the paths (relative to src) that a module's relative imports, exports and module
 *  augmentations refer to. */
function findRelativeImports(code: string, file: string, src: string): string[] {
    return ts.preProcessFile(code, true, true).importedFiles
        .filter(({ fileName }) => /^\.\.?(?:\/|$)/.test(fileName))
        .map(({ fileName }) => {
            const target = posix.join(posix.dirname(file), fileName);
            return src && ['index.ts', 'index.tsx'].some(index => existsSync(join(src, target, index)))
                ? posix.join(target, 'index.ts') : target;
        });
}
