// Writes the pages and the sidebar sections that are not written by hand:
// - docs/components: a page of generic editors (such as `e.Number`), a gallery of each registry's widgets,
//   and a page for each widget, with live examples and a props table, from the packages' doc comments
// - the code of examples/ in the pages that show it (see includeExamples)
// - generated/sidebar.json: the sidebar's items for those, and for functions by topic (see sidebars.ts)
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { includeExamples } from './includeExamples.js';
import { readWidgets, type ApiSymbol, type WidgetInfo } from './readWidgets.js';

const manual = new URL('..', import.meta.url);
const registries = {
    e: { folder: 'editors', title: 'Editors (e)', about: 'Widgets that edit a value in a [holder](/guides/holders).' },
    c: { folder: 'containers', title: 'Containers (c)', about: 'Widgets that contain and arrange other widgets.' },
    m: { folder: 'misc', title: 'Misc (m)', about: 'Buttons, menus, text, pictures and other widgets.' },
};
const defaultTopic = 'For writing widgets and heads';
/** The topics of functions and classes, with the source files that declare those of each. */
const topics: Record<string, string[]> = {
    'Setting up': ['registry', 'mobx', 'reactivity', 'simpleReactivity'],
    Holders: ['holders', 'codecs', 'hooks', 'contexts'],
    'Numbers and units': ['numbers', 'units', 'parseNumericInput'],
    Validation: ['validation'],
    'Dates and times': ['dates', 'parseDateInput'],
    Translation: ['translation', 'translationHelpers', 'translationMaps', 'widgetTranslations'],
    'Message boxes': ['messageBox'],
    Styling: ['styling', 'engineStyling', 'extending', 'sharedSheets', 'compile', 'engine', 'selectors',
              'color', 'grid', 'triangle'],
    Colors: ['colors', 'colorEditing', 'buttonColors', 'presetColors'],
    'SVG drawings': ['svgGradients', 'svgHitTesting', 'matrices', 'icon'],
    [defaultTopic]: [],
};

includeExamples();
const { widgets, aliases, api } = readWidgets();
const pages = new Map(api.map(symbol => [symbol.name, symbol.page]));

mkdirSync(new URL('generated/', manual), { recursive: true });
writeIfChanged(new URL('generated/sidebar.json', manual), JSON.stringify({
    components: writeComponents(), functions: listFunctions(api),
}, undefined, 2));
console.log(`Wrote the pages of ${widgets.length} widgets`);

function writeComponents() {
    const root = new URL('docs/components/', manual), names = new Set<string>();
    writePage('generic', getGenericEditorsPage());
    const galleries = Object.entries(registries).map(([registry, { folder, title, about }]) => {
        const members = widgets.filter(widget => widget.registry === registry);
        const write = (name: string, text: string) => writePage(`${folder}/${name}`, text);
        for (const widget of members)
            write(widget.name, getWidgetPage(widget));
        write('index', [`# ${title}`, about, ...getEditorLookPicker(registry), ...members.flatMap(widget => [
            `## [${widget.name}](${widget.name}.md)`, linkTypes(widget.description),
            ...toDemos(registry, widget.examples.slice(0, 1)),
        ])].join('\n\n') + '\n');
        return {
            type: 'category', label: title, link: { type: 'doc', id: `components/${folder}/index` },
            items: members.map(({ name }) => ({ type: 'doc', id: `components/${folder}/${name}`, label: name })),
        };
    });
    deleteOtherPages();
    return [{ type: 'doc', id: 'components/generic', label: 'Generic editors' }, ...galleries];

    function writePage(name: string, text: string) {
        names.add(`${name}.md`);
        writeIfChanged(new URL(`${name}.md`, root), text);
    }

    /** Deletes the pages of widgets that no longer exist. */
    function deleteOtherPages() {
        for (const path of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
            const name = path.replaceAll('\\', '/');
            if (name.endsWith('.md') && !names.has(name))
                rmSync(new URL(name, root));
        }
    }
}

/** Makes the page of the entries of `e` that are named after types of values. */
function getGenericEditorsPage(): string {
    const linkEditors = (text: string) => text.replace(/`e\.(\w+)`/g, (code, name) => `[${code}](editors/${name}.md)`);
    return [
        '# Generic editors',
        'Use a generic editor to edit a value of some type without choosing a specific widget: `e.Boolean` is a Switch, '
        + 'unless the app [changes that default](/guides/customizing-widgets#changing-the-default-editor-of-a-type). '
        + 'A generic editor takes the props of the standard editors of its type, and the editor that it renders may '
        + 'ignore a prop only if the user can still see and store the same values. To get a particular widget, use '
        + 'its own name, such as `e.CheckBox`, or `e.TextBox` for a password '
        + '(see [Editors](editors/index.md)).',
        ...getEditorLookPicker('e'),
        ...aliases.flatMap(({ registry, name, description, examples }) =>
            [`## ${registry}.${name}`, linkEditors(linkTypes(description)), ...toDemos(registry, examples)]),
    ].join('\n\n') + '\n';
}

function getWidgetPage({ registry, name, description, examples, props }: WidgetInfo): string {
    return [
        `---\ntitle: ${name}\n---`, `# ${registry}.${name}`, linkTypes(description),
        ...getEditorLookPicker(registry), ...toDemos(registry, examples),
        '## Props',
        // The theme's CodeBlock shows it as a table
        '```json props-table\n' + JSON.stringify(props) + '\n```',
    ].join('\n\n') + '\n';
}

/** On pages of editors, gets a block that the theme's CodeBlock shows as a picker, which applies to
 *  all the examples of the page. */
function getEditorLookPicker(registry: string): string[] {
    return registry === 'e' ? ['```text editor-look\n```'] : [];
}

/** Gets live examples. Those of editors are narrower than the page, since most editors are as wide as
 *  their container, which would put their InfoTips far from their controls. */
function toDemos(registry: string, examples: string[]): string[] {
    const options = registry === 'e' ? ' max-width=480' : '';
    return examples.map(code => '```tsx demo' + options + '\n' + code + '```');
}

/** Links names of types in backquotes, such as `GridProps`, to their pages. */
function linkTypes(text: string): string {
    return text.replace(/`([A-Z]\w+)`/g, (match, name) => pages.has(name) ? `[${match}](/${pages.get(name)})` : match);
}

/** Lists the pages of functions and classes in the API reference by topic. */
function listFunctions(symbols: ApiSymbol[]) {
    const byTopic = Map.groupBy(symbols.filter(symbol => /\/(functions|classes)\//.test(symbol.page)), ({ file }) =>
        Object.entries(topics).find(([, files]) => files.includes(file))?.[0] ?? defaultTopic);
    return Object.keys(topics).filter(topic => byTopic.has(topic)).map(topic => ({
        type: 'category', label: topic,
        items: byTopic.get(topic)!.sort((a, b) => a.name.localeCompare(b.name))
            .map(({ name, page }) => ({ type: 'doc', id: page, label: name })),
    }));
}

/** Writes a file unless it has that text already. The dev server rebuilds the site for each file that
 *  is written, and may stop noticing changes in a folder that is deleted and made again. */
function writeIfChanged(file: URL, text: string) {
    if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
        mkdirSync(new URL('.', file), { recursive: true });
        writeFileSync(file, text);
    }
}
