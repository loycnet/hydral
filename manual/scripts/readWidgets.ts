import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { findExamples } from '../src/exampleCode.js';
import type { PropGroup, PropInfo, PropsTableData } from '../src/propsTableData.js';

// Reads the widgets of the registries (`e`, `c` and `m`), with their props, from the packages'
// sources. The TypeScript compiler knows which interface each prop comes from, and in which file, so
// it can tell a widget's own props from inherited ones and from those that a head adds.

export interface WidgetInfo {
    registry: 'e' | 'c' | 'm';
    name: string;
    description: string;
    /** The modules of its live examples. */
    examples: string[];
    props: PropsTableData;
}

/** An entry of `e` named after a type of value, whose props are those of other widgets. */
export type AliasInfo = Omit<WidgetInfo, 'props'>;

/** A symbol that `@loyc/hydral` or one of its subpaths exports. */
export interface ApiSymbol {
    name: string;
    /** Its page in the API reference, such as `api/@loyc/hydral/classes/Unit`. */
    page: string;
    /** The name of the file that declares it, such as `units`. */
    file: string;
}

const root = join(fileURLToPath(import.meta.url), '../../../').replaceAll('\\', '/');
const core = root + '@loyc/hydral/src/';
const registries = { e: 'Editors', c: 'Containers', m: 'MiscComponents' } as const;
/** The heads whose props the tables show, by package, with the files that declare those props. */
const heads = {
    'hydral-html': { label: 'HTML', file: 'src/basics/extras.ts' },
    'hydral-html-mui': { label: 'MUI', file: 'src/basics/extras.ts' },
    'hydral-html-3d': { label: '3D', file: 'src/graphics/extras.ts' },
    'hydral-native': { label: 'Native', file: 'src/basics/extras.ts' },
    'hydral-tui': { label: 'Terminal', file: 'src/widgets/basics/extras.ts' },
};
type HeadPackage = keyof typeof heads;
/** The interfaces of every widget's props, which come last. */
const widgetInterfaces = ['ElementProps', 'ElementAccessibilityProps', 'ElementEventProps'];

export function readWidgets(): { widgets: WidgetInfo[]; aliases: AliasInfo[]; api: ApiSymbol[] } {
    const { config } = ts.readConfigFile(root + 'manual/tsconfig.json', ts.sys.readFile);
    const { options } = ts.parseJsonConfigFileContent({ ...config, include: [], files: [] }, ts.sys, root + 'manual');
    const entryPoints = ['index.ts', 'react/index.ts', 'impl.ts', 'css/index.ts', 'mobx.ts']
        .map(name => core + name);
    const program = ts.createProgram([
        ...entryPoints, core + 'react/widgets/plain.tsx',
        ...Object.entries(heads).map(([name, { file }]) => `${root}@loyc/${name}/${file}`),
    ], options);
    const checker = program.getTypeChecker();
    const documented = new Set<ts.Symbol>();
    // TypeDoc gives a symbol that several entry points export a page under the first of them
    const api = entryPoints.flatMap(readApi)
        .filter((symbol, i, all) => all.findIndex(s => s.name === symbol.name) === i);
    const pages = new Map(api.map(symbol => [symbol.name, symbol.page]));

    const entries = Object.entries(registries).flatMap(([registry, interfaceName]) => {
        const type = checker.getDeclaredTypeOfSymbol(findExport(core + 'react/index.ts', interfaceName));
        const symbols = checker.getPropertiesOfType(type).filter(symbol => /^[A-Z]/.test(symbol.name));
        return symbols.map(symbol => {
            const signatures = symbol.declarations!.filter(ts.isMethodSignature);
            const isAlias = getDeclaringType(signatures[0]) === 'GenericEditors';
            return { registry: registry as WidgetInfo['registry'], symbol, signatures, isAlias };
        });
    });
    const found = entries.filter(entry => !entry.isAlias)
        .map(entry => ({ ...entry, props: readProps(entry.signatures[0]) }));
    // How many widgets have props from each interface
    const uses = new Map<string, number>();
    for (const name of found.flatMap(({ props }) => [...new Set(props.map(prop => prop.from))]))
        uses.set(name, (uses.get(name) ?? 0) + 1);

    return {
        api,
        widgets: found.map(entry => ({ ...describe(entry), props: groupProps(entry.props) }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        // In the order of the sources, which puts the most common types first
        aliases: entries.filter(entry => entry.isAlias).map(describe),
    };

    function describe({ registry, symbol, signatures }: typeof entries[number]): AliasInfo {
        return {
            registry, name: symbol.name,
            description: getDocs(symbol) || getDocs(getPropsSymbol(signatures[0])),
            examples: signatures.flatMap(s => findExamples(s.getFullText(), symbol.name)).map(example => example.code),
        };
    }

    function findExport(file: string, name: string): ts.Symbol {
        const module = checker.getSymbolAtLocation(program.getSourceFile(file)!)!;
        return resolveAlias(checker.getExportsOfModule(module).find(s => s.name === name)!);
    }

    function resolveAlias(symbol: ts.Symbol): ts.Symbol {
        return symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    }

    function readApi(file: string): ApiSymbol[] {
        const subpath = relative(core, file).replaceAll('\\', '/').replace(/\/?index\.ts$|\.ts$/, '');
        const module = checker.getSymbolAtLocation(program.getSourceFile(file)!)!;
        return checker.getExportsOfModule(module).map(symbol => {
            const target = resolveAlias(symbol), { flags, declarations } = target;
            documented.add(target);
            // TypeDoc shows a class exported as a type (`export type { X }` or `type X`) as an interface
            const isTypeOnly = symbol.declarations!.some(d =>
                ts.isExportSpecifier(d) && (d.isTypeOnly || d.parent.parent.isTypeOnly));
            const kind = flags & ts.SymbolFlags.Class ? isTypeOnly ? 'interfaces' : 'classes'
                : flags & ts.SymbolFlags.Interface ? 'interfaces'
                : flags & ts.SymbolFlags.TypeAlias ? 'type-aliases'
                : flags & ts.SymbolFlags.Function ? 'functions'
                : flags & ts.SymbolFlags.Enum ? 'enumerations'
                : flags & ts.SymbolFlags.Module ? 'namespaces' : 'variables';
            return {
                name: symbol.name, page: ['api/@loyc/hydral', subpath, kind, symbol.name].filter(Boolean).join('/'),
                file: /([^/]+)\.tsx?$/.exec(declarations![0].getSourceFile().fileName)![1],
            };
        });
    }

    function getPropsSymbol(signature: ts.MethodSignature): ts.Symbol | undefined {
        const type = checker.getTypeAtLocation(signature.parameters[0]);
        return type.aliasSymbol ?? type.symbol;
    }

    function getDocs(symbol: ts.Symbol | undefined): string {
        return ts.displayPartsToString(symbol?.getDocumentationComment(checker)).replace(/\s*\n\s*/g, ' ').trim();
    }

    interface FoundProp extends PropInfo {
        /** The interface (or type alias) that declares it. */
        from: string;
        head?: HeadPackage;
        /** Whether `from` is part of the type of the widget's props, rather than a base of it. */
        isDirect: boolean;
        /** The names in its type that do not refer to something in the API reference, though the
         *  reference may have another thing of that name: MUI has a `ButtonProps` too. */
        foreignNames?: string[];
    }

    /** Reads the props of a widget. Attributes such as `aria-label` count as one. */
    function readProps(signature: ts.MethodSignature): FoundProp[] {
        const props = new Map<string, FoundProp>();
        const type = checker.getTypeAtLocation(signature.parameters[0]);
        const direct = new Set((type.isIntersection() ? type.types : [type])
            .flatMap(t => [t.aliasSymbol?.name, t.symbol?.name]).concat(type.aliasSymbol?.name));
        for (const symbol of checker.getPropertiesOfType(type)) {
            const declaration = symbol.declarations?.find(d => !/: never;?$/.test(d.getText()));
            const from = declaration && getDeclaringType(declaration);
            if (from === 'AriaAttributes') {
                props.set('aria-*', {
                    name: 'aria-*?', type: from, description: 'The ARIA attributes, such as `aria-label`.',
                    from: 'ElementAccessibilityProps', isDirect: false,
                });
            } else if (from) {
                props.set(symbol.name, {
                    name: symbol.name + (symbol.flags & ts.SymbolFlags.Optional ? '?' : ''),
                    type: getTypeText(symbol, declaration), description: getDocs(symbol), from,
                    head: getHead(declaration), isDirect: direct.has(from),
                    foreignNames: findForeignNames(declaration),
                });
            }
        }
        return [...props.values()];
    }

    /** Gets the type of a prop as it is written or, if it depends on a type parameter of the
     *  interface that declares it, as it is in the widget's props: `readonly T[]` for the `T` of
     *  an `EditorProps<readonly T[]>`. */
    function getTypeText(symbol: ts.Symbol, declaration: ts.Declaration): string {
        const isGeneric = findTypeNames(declaration).some(name =>
            checker.getSymbolAtLocation(name)!.flags & ts.SymbolFlags.TypeParameter);
        const realDecls = symbol.declarations?.filter(d => !/: never;?$/.test(d.getText())) ?? [];
        if (!isGeneric && realDecls.length <= 1)
            return getWrittenType(declaration);
        const text = checker.typeToString(checker.getTypeOfSymbol(symbol), undefined,
            ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope);
        // Omit a repeated default setter type. Optional functions also have an outer
        // `| undefined` and, unless they are a union of functions, an extra pair of parentheses.
        return text.replace(/\b(ReadOnlyHolder|EditorProps)<(\w+), \2>/g, '$1<$2>')
            .replace(/^\((\((?:(?!\) \| \().)*)\) \| undefined$/, '$1').replace(/ \| undefined$/, '');
    }

    function findForeignNames(declaration: ts.Declaration): string[] {
        return findTypeNames(declaration)
            .filter(name => !documented.has(resolveAlias(checker.getSymbolAtLocation(name)!)))
            .map(name => name.text);
    }

    /** Finds the names of types in a declaration, except those qualified by a module's name. */
    function findTypeNames(node: ts.Node): ts.Identifier[] {
        const names = ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) ? [node.typeName] : [];
        ts.forEachChild(node, child => void names.push(...findTypeNames(child)));
        return names;
    }

    /** Puts the props that few other widgets have first, then those of each head, then the
     *  inherited ones, from the interfaces with the fewest users to those of every widget. */
    function groupProps(props: FoundProp[]): PropsTableData {
        const isOwn = (p: FoundProp) => !p.head && (uses.get(p.from) === 1 || (p.isDirect && uses.get(p.from)! <= 2));
        const inherited = Map.groupBy(props.filter(p => !p.head && !isOwn(p)), p => p.from);
        const getRank = (from: string) => widgetInterfaces.indexOf(from) * 1000 + uses.get(from)!;
        const groups: PropGroup[] = [
            ...Object.entries(heads).map(([name, { label }]) => ({
                head: { label, packageName: '@loyc/' + name }, isCollapsed: true,
                props: props.filter(p => p.head === name).map(toPropInfo),
            })).filter(group => group.props.length > 0),
            ...[...inherited].sort(([a], [b]) => getRank(a) - getRank(b)).map(([from, members]) => ({
                // The props of most widgets are the least interesting
                from, isCollapsed: uses.get(from)! > found.length / 2, props: members.map(toPropInfo),
            })),
        ];
        const own = props.filter(isOwn).map(toPropInfo);
        const names = new Set(JSON.stringify([own, groups]).match(/\b[A-Z]\w+/g));
        const foreign = new Set(props.flatMap(p => p.foreignNames ?? []));
        const links = Object.fromEntries([...names].filter(name => pages.has(name) && !foreign.has(name))
            .map(name => [name, '/' + pages.get(name)]));
        return { own, groups, links };
    }
}

function toPropInfo({ name, type, description }: PropInfo): PropInfo {
    return { name, type, description };
}

/** Gets the name of the interface or type alias that a property's declaration is in. The event
 *  handlers, which are in several interfaces that apps do not use, count as those of ElementEventProps. */
function getDeclaringType(declaration: ts.Node): string {
    if (/\/react\/all-purpose\/events\.ts$/.test(declaration.getSourceFile().fileName))
        return 'ElementEventProps';
    let node = declaration.parent;
    while (!ts.isInterfaceDeclaration(node) && !ts.isTypeAliasDeclaration(node))
        node = node.parent;
    return node.name.text;
}

function getWrittenType(declaration: ts.Declaration): string {
    const text = ts.isMethodSignature(declaration)
        ? `(${declaration.parameters.map(p => p.getText()).join(', ')}) => ${declaration.type!.getText()}`
        : ts.isPropertySignature(declaration) ? declaration.type!.getText() : '';
    return text.replace(/\s+/g, ' ');
}

function getHead(declaration: ts.Declaration): HeadPackage | undefined {
    const name = /@loyc\/([\w-]+)\/src/.exec(declaration.getSourceFile().fileName)?.[1];
    return name && name in heads ? name as HeadPackage : undefined;
}
