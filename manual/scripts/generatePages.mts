// Writes the pages and the sidebar sections that are not written by hand:
// - docs/components: a page of the aliases (such as `e.Number`), a gallery of each registry's widgets,
//   and a page for each widget, with live examples and a props table, from the packages' doc comments
// - the code of examples/ in the pages that show it (see includeExamples)
// - generated/sidebar.json: the sidebar's items for those, and for functions by topic (see sidebars.ts)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

import { includeExamples } from './includeExamples.js';
import { readWidgets, type ApiSymbol, type WidgetInfo } from './readWidgets.js';

const manual = new URL('..', import.meta.url);
const registries = {
    e: { folder: 'editors', title: 'Editors (e)', about: 'Widgets that edit a value in a [holder](/guides/holders).' },
    c: { folder: 'containers', title: 'Containers (c)', about: 'Widgets that contain and arrange other widgets.' },
    m: { folder: 'misc', title: 'Misc (m)', about: 'Buttons, menus, text, pictures and other widgets. '
         + '`m` also has a function, `m.installTheme`, which [adds a theme](/guides/styling#installing-a-theme).' },
};
const defaultTopic = 'For writing widgets and heads';
/** The topics of functions and classes, with the source files that declare those of each. */
const topics: Record<string, string[]> = {
    'Setting up': ['registry', 'mobx', 'reactivity', 'simpleReactivity'],
    Holders: ['holders', 'hooks', 'contexts'],
    'Numbers and units': ['numbers', 'units'],
    Validation: ['validation'],
    'Dates and times': ['dates'],
    Translation: ['translation', 'translationHelpers', 'translationMaps', 'widgetTranslations'],
    'Message boxes': ['messageBox'],
    Styling: ['styling', 'engineStyling', 'compile', 'engine', 'selectors', 'color', 'grid', 'triangle'],
    Colors: ['colors', 'colorEditing', 'buttonColors', 'presetColors'],
    'SVG drawings': ['svgGradients', 'svgHitTesting', 'icon'],
    [defaultTopic]: [],
};

includeExamples();
const { widgets, aliases, api } = readWidgets();
const pages = new Map(api.map(symbol => [symbol.name, symbol.page]));

mkdirSync(new URL('generated/', manual), { recursive: true });
writeFileSync(new URL('generated/sidebar.json', manual), JSON.stringify({
    components: writeComponents(), guides: listGuides(), functions: listFunctions(api),
}, undefined, 2));
console.log(`Wrote the pages of ${widgets.length} widgets`);

function writeComponents() {
    const root = emptyFolder('docs/components', manual);
    writeFileSync(new URL('aliases.md', root), getAliasesPage());
    const galleries = Object.entries(registries).map(([registry, { folder, title, about }]) => {
        const members = widgets.filter(widget => widget.registry === registry);
        mkdirSync(new URL(folder, root));
        const write = (name: string, text: string) => writeFileSync(new URL(`${folder}/${name}.md`, root), text);
        for (const widget of members)
            write(widget.name, getWidgetPage(widget));
        write('index', [`# ${title}`, about, ...getLabelPlacementPicker(registry), ...members.flatMap(widget => [
            `## [${widget.name}](${widget.name}.md)`, linkTypes(widget.description),
            ...widget.examples.slice(0, 1).map(toDemo),
        ])].join('\n\n') + '\n');
        return {
            type: 'category', label: title, link: { type: 'doc', id: `components/${folder}/index` },
            items: members.map(({ name }) => ({ type: 'doc', id: `components/${folder}/${name}`, label: name })),
        };
    });
    return [{ type: 'doc', id: 'components/aliases', label: 'Aliases' }, ...galleries];
}

/** Makes the page of the entries of `e` that are named after types of values. */
function getAliasesPage(): string {
    const linkEditors = (text: string) => text.replace(/`e\.(\w+)`/g, (code, name) => `[${code}](editors/${name}.md)`);
    return [
        '# Aliases',
        'Use an alias to edit a value of some type without choosing a widget: `e.Boolean` is a Switch, unless the app '
        + '[changes that default](/guides/extending-hydral#changing-the-default-editor-of-a-type). An alias takes the '
        + 'props of the standard editors of its type, and the editor that it renders may ignore a prop only if the '
        + 'user can still see and store the same values. To get a particular widget, use its own name, such as '
        + '`e.CheckBox`, or `e.TextBox` for a password '
        + '(see [Editors](editors/index.md)).',
        ...getLabelPlacementPicker('e'),
        ...aliases.flatMap(({ registry, name, description, examples }) =>
            [`## ${registry}.${name}`, linkEditors(linkTypes(description)), ...examples.map(toDemo)]),
    ].join('\n\n') + '\n';
}

function getWidgetPage({ registry, name, description, examples, props }: WidgetInfo): string {
    return [
        `---\ntitle: ${name}\n---`, `# ${registry}.${name}`, linkTypes(description),
        ...getLabelPlacementPicker(registry), ...examples.map(toDemo),
        '## Props',
        // The theme's CodeBlock shows it as a table
        '```json props-table\n' + JSON.stringify(props) + '\n```',
    ].join('\n\n') + '\n';
}

/** On pages of editors, gets a block that the theme's CodeBlock shows as a picker, which applies to
 *  all the examples of the page. */
function getLabelPlacementPicker(registry: string): string[] {
    return registry === 'e' ? ['```text label-placement\n```'] : [];
}

function toDemo(code: string): string {
    return '```tsx demo\n' + code + '```';
}

/** Links names of types in backquotes, such as `GridProps`, to their pages. */
function linkTypes(text: string): string {
    return text.replace(/`([A-Z]\w+)`/g, (match, name) => pages.has(name) ? `[${match}](/${pages.get(name)})` : match);
}

function listGuides() {
    const order = ['holders', 'head-neutral', 'styling'];
    const getRank = (id: string) => (order.indexOf(id) + order.length + 1) % (order.length + 1);
    return readdirSync(new URL('docs/guides/', manual)).map(name => name.replace(/\.mdx?$/, ''))
        .sort((a, b) => getRank(a) - getRank(b) || a.localeCompare(b)).map(id => `guides/${id}`);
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

/** Makes an empty folder, in place of an earlier one that this script wrote. */
function emptyFolder(path: string, base: URL): URL {
    const url = new URL(path + '/', base);
    rmSync(url, { recursive: true, force: true });
    mkdirSync(url, { recursive: true });
    return url;
}
