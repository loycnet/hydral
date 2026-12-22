// Writes the pages and the sidebar sections that are not written by hand:
// - docs/components: a gallery of each registry's widgets, and a page for each widget, with its live
//   examples and a table of its props, from the doc comments in the packages' sources
// - docs/guides: copies of the guides in the repository's docs folder
// - generated/sidebar.json: the sidebar's items for those, and for functions by topic (see sidebars.ts)
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { readWidgets, type ApiSymbol, type WidgetInfo } from './readWidgets.js';

const manual = new URL('..', import.meta.url), repository = new URL('../../', import.meta.url);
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

const { widgets, api } = readWidgets();
const pages = new Map(api.map(symbol => [symbol.name, symbol.page]));

mkdirSync(new URL('generated/', manual), { recursive: true });
writeFileSync(new URL('generated/sidebar.json', manual), JSON.stringify({
    components: writeComponents(), guides: copyGuides(), functions: listFunctions(api),
}, undefined, 2));
console.log(`Wrote the pages of ${widgets.length} widgets`);

function writeComponents() {
    const root = emptyFolder('docs/components', manual);
    return Object.entries(registries).map(([registry, { folder, title, about }]) => {
        const members = widgets.filter(widget => widget.registry === registry);
        mkdirSync(new URL(folder, root));
        const write = (name: string, text: string) => writeFileSync(new URL(`${folder}/${name}.md`, root), text);
        for (const widget of members)
            write(widget.name, getWidgetPage(widget));
        // The theme's CodeBlock shows it as a picker for all the examples of the page
        const picker = registry === 'e' ? ['```text label-placement\n```'] : [];
        write('index', [`# ${title}`, about, ...picker, ...members.flatMap(widget => [
            `## [${widget.name}](${widget.name}.md)`, linkTypes(widget.description),
            ...widget.examples.slice(0, 1).map(toDemo),
        ])].join('\n\n') + '\n');
        return {
            type: 'category', label: title, link: { type: 'doc', id: `components/${folder}/index` },
            items: members.map(({ name }) => ({ type: 'doc', id: `components/${folder}/${name}`, label: name })),
        };
    });
}

function getWidgetPage({ registry, name, description, examples, props }: WidgetInfo): string {
    return [
        `---\ntitle: ${name}\n---`, `# ${registry}.${name}`, linkTypes(description), ...examples.map(toDemo),
        '## Props',
        // The theme's CodeBlock shows it as a table
        '```json props-table\n' + JSON.stringify(props) + '\n```',
    ].join('\n\n') + '\n';
}

function toDemo(code: string): string {
    return '```tsx demo\n' + code + '```';
}

/** Links names of types in backquotes, such as `GridProps`, to their pages. */
function linkTypes(text: string): string {
    return text.replace(/`([A-Z]\w+)`/g, (match, name) => pages.has(name) ? `[${match}](/${pages.get(name)})` : match);
}

function copyGuides() {
    const target = emptyFolder('docs/guides', manual), source = new URL('docs/', repository);
    const names = readdirSync(source).filter(name => name.endsWith('.md'));
    for (const name of names) {
        const text = readFileSync(new URL(name, source), 'utf8');
        // The design notes are not part of the manual
        writeFileSync(new URL(name, target),
                      text.replace(/\]\(design\//g, '](https://github.com/loycnet/hydra/blob/master/docs/design/'));
    }
    const order = ['holders', 'head-neutral', 'styling'];
    const getRank = (id: string) => (order.indexOf(id) + order.length + 1) % (order.length + 1);
    return names.map(name => name.slice(0, -3)).sort((a, b) => getRank(a) - getRank(b) || a.localeCompare(b))
        .map(id => `guides/${id}`);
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
