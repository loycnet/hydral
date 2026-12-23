import { c, e, m, useHeldState } from '@loyc/hydral/react';
import '@loyc/hydral/react/colorSelect';
import ChevronRight from '@loyc/hydral-icons/ChevronRight';
import ExpandMore from '@loyc/hydral-icons/ExpandMore';
import { Unit, type Holder } from '@loyc/hydral';
import { box, isHtmlHead, Observer, s } from '@loyc/hydral/react';
import { DataTable, TableConfig, WatchableSet, type DataTableColumn, type TableTheme } from 'datatable-tree';
import { useState, type ReactNode } from 'react';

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

/** Makes a cell renderer that runs again when a box that it reads changes. */
function observe(render: (row: Tank | Site) => ReactNode): DataTableColumn<Tank | Site>['renderCell'] {
    return ({ item }) => <Observer>{() => render(item)}</Observer>;
}
/** The same, for cells that only tanks have. */
function observeTank(render: (tank: Tank) => ReactNode) {
    return observe(row => 'tanks' in row ? null : render(row));
}

/** A line chart, or in a terminal, a row of blocks. */
function Sparkline({ values, color }: { values: number[]; color: string }) {
    const points = values.map((value, i) => `${i * 12 + 1},${23 - value * 22}`).join(' ');
    const blocks = values.map(value => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(value * 8))]).join('');
    return (
        <m.Svg width={110} height={24} viewBox="0 0 110 24" aria-label="How full, by day"
               fallback={<m.Span style={{ color }}>{blocks}</m.Span>}>
            <s.Polygon points={`1,24 ${points} 109,24`} fill={color} fillOpacity={0.2}/>
            <s.Polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"/>
        </m.Svg>
    );
}

// datatable.css reads these through CSS variables, which heads that ignore the file support too
const theme: TableTheme = {
    rowBackground: 'var(--h-background, #ffffff)',
    rowBorder: '1px solid var(--h-line, #afb8c1)',
    selectedBackground: 'color-mix(in srgb, var(--h-background, #ffffff), var(--h-accent, #0b63c5) 25%)',
    hoverSelectedBackground: 'color-mix(in srgb, var(--h-background, #ffffff), var(--h-accent, #0b63c5) 35%)',
    cellPadding: '4px 6px',
};
// What this table needs of datatable.css, for those heads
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
        { name: 'name', heading: 'Tank', width: 150, cellProps: { style: pinned }, headingProps: { style: pinned },
          renderCell: ({ item, depth, children }, cell) =>
              <c.FlexRow gap={0} style={{ paddingLeft: depth * 20 }}>
                  {children ? <m.Button style={flatStyle} aria-label={cell.isExpanded ? 'Collapse' : 'Expand'}
                                        onClick={event => {
                                            event.stopPropagation(); // A click on the row selects it
                                            cell.toggleExpanded();
                                        }}>
                      <m.Icon icon={cell.isExpanded ? ExpandMore : ChevronRight}/>
                  </m.Button> : null}
                  <m.Span>{item.name}</m.Span>
              </c.FlexRow> },
        { name: 'color', heading: 'Color', width: 185, noSort: true,
          renderCell: observeTank(tank => <e.ColorSelect label="Color" labelPlacement="none" value={tank.color}/>) },
        { name: 'history', heading: 'Last 10 days', width: 130, noSort: true,
          renderCell: observeTank(tank => <Sparkline values={tank.history} color={tank.color.get()}/>) },
        { name: 'level', heading: 'Level', width: 110, getSortableValue: ({ item }) => getLevel(item),
          renderCell: observe(row => <m.ProgressBar value={getLevel(row)} aria-label="Level"/>) },
        { name: 'volume', heading: 'Volume', width: 140, getSortableValue: ({ item }) => getVolume(item),
          renderCell: observe(row => 'tanks' in row ? <m.Span>{liters.format(getVolume(row))}</m.Span>
              : <e.NumberBox label="Volume" labelPlacement="none" value={row.volume} unit={liters}
                             min={0} max={row.capacity} step={0.05}/>) },
        { name: 'product', heading: 'Product', width: 150,
          getSortableValue: ({ item }) => 'tanks' in item ? '' : item.product.get(),
          renderCell: observeTank(tank => <e.Select label="Product" labelPlacement="none" value={tank.product}
                                                    options={['Canola oil', 'Diesel', 'Molasses', 'Water']}/>) },
        { name: 'pump', heading: 'Pump', width: 80, noSort: true,
          renderCell: observeTank(tank => <e.Switch label="Pump" labelPlacement="none" value={tank.pump}/>) },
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
