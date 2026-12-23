---
title: Third-party components
---

# Third-party React components

React components that were not written for Hydral can work in it, and not only in web pages. The table below
is a `DataTable` from [datatable-tree](https://www.npmjs.com/package/datatable-tree), an npm package that renders
`<table>`, `<tr>` and `<td>` and knows nothing about Hydral. It runs unmodified in every head, with Hydral widgets
in its cells:

```tsx demo height=420 file=examples/TankTable.tsx
import { c, e, m, useHeldState } from '@loyc/hydral/react';
import '@loyc/hydral/react/colorSelect';
import ChevronRight from '@loyc/hydral-icons/ChevronRight';
import ExpandMore from '@loyc/hydral-icons/ExpandMore';
import { Unit, type Holder } from '@loyc/hydral';
import { box, isHtmlHead, reactive, s } from '@loyc/hydral/react';
import {
    DataTable, plainReactivityAdapter, setReactivityAdapter, TableConfig, WatchableSet, type DataTableColumn,
    type ReactivityAdapter, type TableTheme,
} from 'datatable-tree';
import { useState, type ReactNode } from 'react';

// Makes a row render again when a box that a column's `getValue` reads changes
setReactivityAdapter({ ...plainReactivityAdapter, observer: reactive as ReactivityAdapter['observer'] });

interface Tank {
    name: string;
    capacity: number; // m³, as is the volume
    history: number[]; // how full it was each day, from 0 to 1
    volume: Holder<number>;
    color: Holder<string>;
    product: Holder<string>;
    pump: Holder<boolean>;
}
interface Site {
    name: string;
    tanks: Tank[];
}

const liters = new Unit('L', 1000, { decimals: 0 });

function makeTank(name: string, capacity: number, color: string, product: string, history: number[]): Tank {
    const volume = box(capacity * history[history.length - 1]);
    return { name, capacity, history, volume, color: box(color), product: box(product), pump: box(volume.get() > 1) };
}

function makeSites(): Site[] {
    return [
        { name: 'North field', tanks: [
            makeTank('Tank 1', 2, '#d9480f', 'Diesel', [.9, .82, .7, .66, .5, .42, .95, .9, .8, .72]),
            makeTank('Tank 2', 1.2, '#1971c2', 'Water', [.2, .24, .3, .33, .41, .5, .55, .6, .71, .78]),
            makeTank('Tank 3', 3, '#2f9e44', 'Canola oil', [.6, .55, .62, .5, .58, .47, .52, .4, .45, .35]),
        ] },
        { name: 'South field', tanks: [
            makeTank('Tank 4', 1.5, '#9c36b5', 'Molasses', [.3, .3, .29, .8, .79, .78, .6, .6, .59, .4]),
            makeTank('Tank 5', 2.4, '#e8a400', 'Diesel', [.5, .7, .9, .7, .5, .3, .5, .7, .9, .97]),
        ] },
    ];
}

/** Gets the tanks of a row, which is a tank or a site. */
function getTanks(row: Tank | Site): Tank[] {
    return 'tanks' in row ? row.tanks : [row];
}
function sum(numbers: number[]): number {
    return numbers.reduce((a, b) => a + b, 0);
}
function getVolume(row: Tank | Site): number {
    return sum(getTanks(row).map(tank => tank.volume.get()));
}
function getLevel(row: Tank | Site): number {
    return getVolume(row) / sum(getTanks(row).map(tank => tank.capacity));
}

/** Makes a cell renderer for cells that only tanks have. */
function renderIfTank(render: (tank: Tank) => ReactNode): DataTableColumn<Tank | Site>['renderCell'] {
    return ({ item }) => 'tanks' in item ? null : render(item);
}

/** A line chart, or in a terminal, a row of blocks. */
const Sparkline = reactive(function Sparkline({ tank }: { tank: Tank }) {
    const color = tank.color.get();
    const points = tank.history.map((level, i) => `${i * 12 + 1},${23 - level * 22}`).join(' ');
    const blocks = tank.history.map(level => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(level * 8))]).join('');
    return (
        <m.Svg width={110} height={24} viewBox="0 0 110 24" aria-label="How full, by day"
               fallback={<m.Span style={{ color }}>{blocks}</m.Span>}>
            <s.Polygon points={`1,24 ${points} 109,24`} fill={color} fillOpacity={0.2}/>
            <s.Polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"/>
        </m.Svg>
    );
});

const theme: TableTheme = {
    rowBackground: 'var(--h-background, #ffffff)',
    rowBorder: '1px solid var(--h-line, #afb8c1)',
    selectedBackground: 'color-mix(in srgb, var(--h-background, #ffffff), var(--h-accent, #0b63c5) 25%)',
    hoverSelectedBackground: 'color-mix(in srgb, var(--h-background, #ffffff), var(--h-accent, #0b63c5) 35%)',
    cellPadding: '4px 6px',
};

// Styles used in non-HTML heads that don't support real CSS
const styleWithoutCss = {
    '& GridRow': { backgroundColor: 'var(--dtbl-row-bg)', borderBottom: 'var(--dtbl-row-border)' },
    '& .dtbl-selected': { backgroundColor: 'var(--dtbl-selected-bg)' },
    '& GridRow > Div': { padding: 'var(--dtbl-cell-padding)', display: 'flex', flexGrow: 1, justifyContent: 'center' },
    '& GridRow > Div.th': { display: 'block' }, // so that the sort arrow stays beside the text
} as const;

const flatStyle = {
    width: 20, minWidth: 0, minHeight: 0, padding: 0, borderColor: 'transparent', backgroundColor: 'transparent',
    boxShadow: 'none', outline: isHtmlHead() ? undefined : 'none',
};

function TankTable() {
    const [sites] = useState(makeSites);
    const [expanded] = useState(() => {
        const set = new WatchableSet<Tank | Site>();
        sites.forEach(site => set.add(site));
        return set;
    });
    const scrollX = useHeldState(0), isHtml = isHtmlHead();
    // Only browsers have `position: sticky`
    const pinned = isHtml
        ? { position: 'sticky', left: 0, zIndex: 2, background: 'inherit', backdropFilter: 'blur(12px)' } as const
        : { position: 'relative', left: scrollX.get(), backgroundColor: 'inherit' } as const;
    const columns: DataTableColumn<Tank | Site>[] = [
        {
            name: 'name',
            heading: 'Tank',
            width: 150,
            headingProps: { style: pinned },
            cellProps: { style: pinned },
            renderCell: ({ item, depth, children }, cell) => (
                <c.FlexRow gap={0} style={{ paddingLeft: depth * 20 }}>
                    {children && (
                        <m.Button
                            style={flatStyle}
                            aria-label={cell.isExpanded ? 'Collapse' : 'Expand'}
                            onClick={event => {
                                event.stopPropagation(); // A click on the row selects it
                                cell.toggleExpanded();
                            }}
                        >
                            <m.Icon icon={cell.isExpanded ? ExpandMore : ChevronRight}/>
                        </m.Button>
                    )}
                    <m.Span>{item.name}</m.Span>
                </c.FlexRow>
            ),
        },
        {
            name: 'color',
            heading: 'Color',
            width: 185,
            noSort: true,
            renderCell: renderIfTank(tank => (
                <e.ColorSelect label="Color" labelPlacement="none" value={tank.color}/>
            )),
        },
        {
            name: 'history',
            heading: 'Last 10 days',
            width: 130,
            noSort: true,
            renderCell: renderIfTank(tank => <Sparkline tank={tank}/>),
        },
        {
            name: 'level',
            heading: 'Level',
            width: 110,
            getValue: getLevel,
            renderCell: (_, { value }) => <m.ProgressBar value={value as number} aria-label="Level"/>,
        },
        {
            name: 'volume',
            heading: 'Volume',
            width: 140,
            getValue: getVolume,
            renderCell: ({ item }, { value }) => 'tanks' in item ? (
                <m.Span>{liters.format(value as number)}</m.Span>
            ) : (
                <e.NumberBox
                    label="Volume" labelPlacement="none" value={item.volume}
                    unit={liters} min={0} max={item.capacity} step={0.05}
                />
            ),
        },
        {
            name: 'product',
            heading: 'Product',
            width: 150,
            getSortableValue: ({ item }) => 'tanks' in item ? '' : item.product.get(),
            renderCell: renderIfTank(tank => (
                <e.Select
                    label="Product" labelPlacement="none" value={tank.product}
                    options={['Canola oil', 'Diesel', 'Molasses', 'Water']}
                />
            )),
        },
        {
            name: 'pump',
            heading: 'Pump',
            width: 80,
            noSort: true,
            renderCell: renderIfTank(tank => <e.Switch label="Pump" labelPlacement="none" value={tank.pump}/>),
        },
    ];
    for (const column of columns)
        column.noResize = !isHtml; // it drags with DOM events
    return (
        <TableConfig theme={theme} icons={{ sortAscending: '▲', sortDescending: '▼' }}>
            <c.Scroller sizing="fit" scrollX={scrollX} style={isHtml ? undefined : styleWithoutCss}>
                <DataTable<Tank | Site> list={sites} getChildren={row => 'tanks' in row ? row.tanks : undefined}
                    getKey={row => row.name} columns={columns} expandedParents={expanded} selMode="multi"
                    style={{ overflow: 'visible' }}
                    tableProps={{ style: {
                        width: 945, gridTemplateColumns: columns.map(col => `${col.width}px`).join(' '),
                    } }}/>
            </c.Scroller>
        </TableConfig>
    );
}
```

Try it: click a heading to sort, click a row to select it (Ctrl+click selects several), collapse a site, or
scroll sideways: the first column stays in place. Changing a volume changes its level, and changing a color
recolors the chart. Turn on "Code below" to see how it is made.

## Which components work?

**In the HTML, MUI and 3D heads, nearly all React components work, without any setup.** These heads render with
React DOM, so a component made for web pages is at home in them. Use it as in any React app, and import its style
sheet if it has one.

**The native and terminal heads have no HTML elements**, so there a component must be one of these:

1. A component without elements of its own: a hook, a context, or a component that renders what you give it.
2. A component made for that platform, such as one for React Native. It works in that head only.
3. A component whose HTML is simple enough for Hydral to translate, as datatable-tree's is. The rest of this page
   is about these.

For anything else, use `c.Html`, which shows its children in the heads that render HTML and a `fallback` in the
others (see [Writing head-neutral UI](guides/head-neutral.md)).

## How the translation works

A compiled component calls a JSX runtime, `react/jsx-runtime`, to make its elements. Hydral has a runtime of its
own, `@loyc/hydral/jsx/jsx-runtime`, which makes widgets of common HTML tags and passes everything else to React:

| The component renders | Hydral makes |
|---|---|
| `<div>`, `<p>` | `c.Div` |
| `<span>`, `<b>`, `<i>`, `<code>` and other text tags | `m.Span` |
| `<h1>` to `<h6>` | `m.Heading` |
| `<table>`, `<tr>`, `<td>`, `<th>` | `c.Grid`, `c.GridRow`, `c.Div` |
| `<a>`, `<img>`, `<progress>` | `m.Link`, `m.Image`, `m.ProgressBar` |

So you tell your bundler to give the package Hydral's runtime instead of React's. The package itself does not change.

## Setting it up

These steps are for the native and terminal heads. In the HTML, MUI and 3D heads, you only import the
package's style sheet (see step 3).

### 1. Redirect the package's JSX runtime

Redirect it for the packages that need it, not for the whole app: React Native's own components, for example,
must keep React's runtime.

With **Metro** (React Native), in `metro.config.js`:

```js
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

module.exports = mergeConfig(getDefaultConfig(__dirname), {
    resolver: {
        resolveRequest(context, name, platform) {
            const isTable = /[\\/]node_modules[\\/]datatable-tree[\\/]/.test(context.originModulePath);
            const path = isTable && name === 'react/jsx-runtime' ? '@loyc/hydral/jsx/jsx-runtime' : name;
            return context.resolveRequest(context, path, platform);
        },
    },
});
```

With **Node.js 22.15+** and no bundler (the terminal head), in a file that you load first, with
`node --import ./hydral-jsx.mjs app.js`:

```js
// hydral-jsx.mjs
import { registerHooks } from 'node:module';

registerHooks({
    resolve(name, context, nextResolve) {
        const isTable = context.parentURL?.includes('/node_modules/datatable-tree/');
        return nextResolve(isTable && name === 'react/jsx-runtime' ? '@loyc/hydral/jsx/jsx-runtime' : name, context);
    },
});
```

With **Vite**, as a plugin (this is how this manual builds its Native and Terminal tabs):

```js
const convertTableJsx = {
    name: 'convert-jsx',
    enforce: 'pre',
    resolveId(id, importer) {
        if (id === 'react/jsx-runtime' && importer?.includes('/node_modules/datatable-tree/'))
            return this.resolve('@loyc/hydral/jsx/jsx-runtime', importer);
    },
};
```

If you cannot configure a bundler, `initUi` has a last resort, `globallyReplaceElementCreation`, but it cannot
reach packages that are ES modules, such as datatable-tree
(see [Writing head-neutral UI](guides/head-neutral.md#converting-third-party-elements-globallyreplaceelementcreation)).

### 2. Call `initUi` before anything renders

The runtime looks up `c.Grid` and the other widgets when the component makes its elements, so the head must be
installed by then.

### 3. Replace the style sheet

CSS files have no effect outside browsers, and Metro and Node.js cannot even import them. In a web page, write
`import 'datatable-tree/datatable.css'`, but only in the code that is specific to that head, such as the file that
calls `initUi`. For the other heads, write the rules that matter in
[Hydral's style language](guides/styling.md). Elements keep their class names, so a rule can select
`.dtbl-selected`, or `GridRow` for every `<tr>`. The example passes such rules to a container's `style`
(`styleWithoutCss`); `m.installTheme` would apply them to the whole app.

### 4. Give tables their column widths

In Hydral, a `<table>` is a `c.Grid`, which cannot count the columns of rows that other components render. So give the
table a `gridTemplateColumns` style, such as `'150px 1fr'`. Browsers ignore it on a `<table>`.

### 5. Wrap text in `m.Span`

When you give the component a function or a component that returns text, such as `renderCell`, return
`<m.Span>text</m.Span>`. Only browsers can show bare text inside any element.

## What breaks components made for HTML

These things work in the HTML, MUI and 3D heads, and fail in the native and terminal heads. To judge a component, search
its source code for them.

| The component... | What happens in the native and terminal heads | What you can do |
|---|---|---|
| Renders tags that are not in the table above, such as `<button>`, `<input>`, `<select>`, `<ul>`, `<svg>` or `<canvas>` | React Native throws an error; the terminal shows an empty box, or throws if there is text in it | See if a prop can replace that part. datatable-tree takes `icons` and `renderIconButton`; the example makes its own expand button with `m.Button`. |
| Uses the DOM through a ref or an effect: `ref.current.addEventListener`, `offsetWidth`, `document`, `window` | An error, often only when the user does something | Turn the feature off. datatable-tree resizes columns this way, so the example sets `noResize`. |
| Relies on `ResizeObserver` or `IntersectionObserver` | Neither exists there | datatable-tree checks for `IntersectionObserver`, and shows every row without it. Many components do not check. |
| Relies on its CSS file, or a CSS-in-JS library such as Emotion | It appears without styles | Write the rules again (step 3). |
| Uses CSS that Hydral's style language lacks: `calc()`, `display: inline-block`, `float`, `position: sticky` or `fixed`, `@media` | The declaration is ignored, with a warning in the console | Override the style. For a pinned column, the example moves the cells by the scroll position of the `c.Scroller`. |
| Scrolls with `overflow: auto` | The content is cut off, or overflows | Put the component in a `c.Scroller`. |
| Uses `createPortal` from `react-dom`, as most dialogs and drop-down lists do | An error | Use `c.Popup`, `c.Modal` or `e.Select`. |
| Makes elements with `React.createElement('div')`, or was compiled with the older JSX transform, which does the same | The redirected runtime never sees those elements | Compile its source yourself with the newer transform, or try `globallyReplaceElementCreation`. |
| Needs a child to be a particular tag, such as `child.type === 'td'` | It does not recognize the widget | Usually nothing. |

### The Native tab is a web page

The Native tabs of this manual run in your browser through react-native-web, which does have a `document`, and which
renders HTML tags that a phone would reject. So a component that works in a Native tab can still fail on a phone. Test
it on a device or an emulator.

### Does the component re-render?

Hydral's widgets re-render when a holder that they read changes, but a third-party component does not know about
holders. There are two ways to tell it:

- Connect the library to Hydral's reactivity, if it lets you. The example passes Hydral's `reactive` to
  datatable-tree's `setReactivityAdapter`, so a row renders again when a holder that a column's `getValue` reads
  changes. datatable-tree does not track what `renderCell` reads.
- Read holders in components of your own that are wrapped in `reactive`, as the example's `Sparkline` is, or inside
  `<Observer>`. Hydral's editors do so already, so a cell that only passes a holder to an editor needs neither.
