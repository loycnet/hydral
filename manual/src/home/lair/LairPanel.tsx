import '@loyc/hydral/react/colorSelect';
import type {} from '@loyc/hydral-html-3d';
import type {} from '@loyc/hydral-html-mui';
import ChevronRight from '@loyc/hydral-icons/ChevronRight';
import ExpandMore from '@loyc/hydral-icons/ExpandMore';
import { Unit, type Holder } from '@loyc/hydral';
import { c, e, isHtmlHead, m, Observer, reactive } from '@loyc/hydral/react';
import { DataTable, TableConfig, WatchableSet, type DataTableColumn, type TableTheme } from 'datatable-tree';
import { useMemo, type ReactNode } from 'react';

import type { HeadName } from '../../heads';
import { Chart, Sparkline } from './Chart';
import { getHeadIds, preys, type PanelState, type PartId } from './lairState';
import { getLairColors, installLairTheme } from './lairThemes';
import { Radar } from './Radar';

export interface LairPanelProps {
    head: HeadName;
    /** Holders of the state (see `panelState`). */
    lair: { [K in keyof PanelState]: Holder<PanelState[K]> };
}

const celsius = new Unit('°C', 1, { offset: -273.15, decimals: 0 });
const ember = '#ff7a2f', blood = '#e0402f', sea = '#2fa39a', moss = '#7da34a', gold = '#d9a62e';

/** The controls of the hydra's lair: a table of its parts beside a chart of the chosen one and some
 *  settings. Its layout is a grid of 10 by 20 pixels, the size of a terminal's characters, so that
 *  every head puts its widgets at (nearly) the same places. */
export const LairPanel = reactive(function LairPanel({ head, lair }: LairPanelProps) {
    installLairTheme(head); // before the first widgets render, since not all heads restyle them later
    const width = lair.width.get(), height = lair.height.get();
    const bodyHeight = height - 100;
    // The panes overlap: a 3D head leans the one behind
    const leftSize = Math.min(430, width - 80), rightSize = Math.min(480, width - 40);
    return (
        <c.Div className="lair" style={{
            width, height, position: 'relative', overflow: 'hidden',
            '--h-label-width': width >= 460 ? '100px' : '50px',
            ...getLairColors(head, lair.isDark.get()),
        }}>
            <Row height={40} className="lair-header">
                <m.Span className="lair-title" style={{ flex: '1 1 0', minWidth: 0 }}>
                    {width >= 460 ? `${lair.name.get() || 'Nobody'}’s lair` : 'Lair'}
                </m.Span>
                <Cell width={width >= 460 ? 200 : 140}>
                    <e.TextBox id={`${head}-search`} label="Find a part" labelPlacement="none" placeholder="Find a part"
                               value={lair.search}/>
                </Cell>
            </Row>
            <c.SplitPane style={{ width, height: bodyHeight }} focused={lair.pane}
                         left={{ size: leftSize, minSize: 200 }} right={{ size: rightSize, minSize: 200 }}
                         surface3d={[
                             { bumpKind: 'plaster', bumpScale: 0.9, roughness: 0.6, lights: [
                                 { edge: 'left', position: 0.7, color: '#58d6c4', intensity: 0.5, distance: 500 },
                             ] },
                             { bumpKind: 'grain', bumpScale: 0.6, roughness: 0.4, metalness: 0.2, lights: [
                                 { edge: 'bottom', position: 0.12, color: '#ff6a2a', intensity: 1.1, distance: 460 },
                                 { edge: 'bottom', position: 0.9, color: '#ffb070', intensity: 0.5, distance: 380 },
                             ] },
                         ]}>
                <PartTable head={head} lair={lair}/>
                <Details head={head} lair={lair} width={Math.max(rightSize, width - leftSize)} height={bodyHeight}/>
            </c.SplitPane>
            <Row height={60} className="lair-footer">
                <Cell width={140}>
                    <m.Button id={`${head}-fire`} primary aria-pressed={lair.fire.get()}
                              onClick={() => lair.fire.set(!lair.fire.get())}>
                        {lair.fire.get() ? 'Hold fire' : 'Breathe fire'}
                    </m.Button>
                </Cell>
                <Cell width={110}>
                    <m.Button id={`${head}-alarm`} color={lair.isAlarmOn.get() ? 'error' : undefined}
                              aria-pressed={lair.isAlarmOn.get()}
                              onClick={() => lair.isAlarmOn.set(!lair.isAlarmOn.get())}>
                        {lair.isAlarmOn.get() ? 'Silence' : 'Alarm'}
                    </m.Button>
                </Cell>
                {width >= 460 && <m.Span className="lair-status" style={{ flex: '1 1 0', minWidth: 0 }}>
                    {getNews(lair)}
                </m.Span>}
            </Row>
        </c.Div>
    );
});

/** Says what the closest intruder does. */
function getNews(lair: LairPanelProps['lair']): string {
    const closest = [...lair.intruders.get()].sort((a, b) => a.distance - b.distance)[0];
    const isFleeing = lair.isAlarmOn.get() || lair.fire.get();
    return `${closest.kind} ${isFleeing ? 'fleeing' : 'approaching'}, ${Math.round(closest.distance * 900)} m`;
}

/** A row of `Cell`s. */
function Row(p: { height: number; className?: string; children: ReactNode }) {
    return <c.FlexRow gap={10} className={p.className}
                      style={{ height: p.height, padding: '0 10px', alignItems: 'center' }}>{p.children}</c.FlexRow>;
}

/** Room for one widget, which the heads' own sizes of widgets do not change. */
function Cell(p: { width?: number; children: ReactNode }) {
    return (
        <c.FlexCol gap={0} className="lair-cell"
                   style={{ width: p.width, height: 40, flexShrink: 0 }}>{p.children}</c.FlexCol>
    );
}

interface Part {
    id: PartId;
    name: string;
    color: string;
}
interface PartGroup {
    id: 'heads' | 'organs';
    name: string;
    parts: Part[];
}

const headNames = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'];

// The table tells rows apart by identity
const groups: PartGroup[] = [
    { id: 'heads', name: 'Heads',
      parts: getHeadIds(9).map((id, i) => ({ id, name: `${headNames[i]} head`, color: sea })) },
    { id: 'organs', name: 'Organs', parts: [
        { id: 'heart', name: 'Heart', color: blood }, { id: 'fire', name: 'Fire gland', color: ember },
        { id: 'stomach', name: 'Stomach', color: gold }, { id: 'hide', name: 'Hide', color: moss },
    ] },
];
const parts = groups.flatMap(group => group.parts);

const tableTheme: TableTheme = {
    rowBackground: 'transparent',
    rowBorder: '1px solid var(--h-line, #afb8c1)',
    selectedBackground: 'color-mix(in srgb, transparent, var(--h-accent, #0b63c5) 30%)',
    hoverSelectedBackground: 'color-mix(in srgb, transparent, var(--h-accent, #0b63c5) 40%)',
    cellPadding: '0 5px',
};

/** A tree of the hydra's parts, made with the npm package `datatable-tree`, which is not made for
 *  Hydral (see the manual's page about third-party components). */
const PartTable = reactive(function PartTable({ head, lair }: LairPanelProps) {
    const isHtml = isHtmlHead(), muzzled = lair.muzzled.get(), collapsed = lair.collapsed.get();
    const expanded = useMemo(() => {
        const set = new WatchableSet<Part | PartGroup>();
        groups.filter(group => !collapsed.includes(group.id)).forEach(group => set.add(group));
        return set;
    }, [collapsed]);
    const columns: DataTableColumn<Part | PartGroup>[] = [
        { name: 'name', heading: 'Part', width: 150, noSort: true, renderCell: ({ item }) => 'parts' in item
            ? <m.Button className="lair-expander" muiButton={textButton} aria-expanded={!collapsed.includes(item.id)}
                        onClick={event => {
                            event.stopPropagation();
                            lair.collapsed.set(collapsed.includes(item.id) ? collapsed.filter(id => id !== item.id)
                                : [...collapsed, item.id]);
                        }}>
                <m.Icon icon={collapsed.includes(item.id) ? ChevronRight : ExpandMore}/>
                <m.Span class="b">{item.name}</m.Span>
            </m.Button>
            : <m.Button className="lair-expander" muiButton={textButton} style={{ marginLeft: 20 }}
                        aria-pressed={lair.part.get() === item.id} onClick={() => lair.part.set(item.id)}>
                {item.name}
            </m.Button> },
        { name: 'trend', heading: 'Trend', width: 104, noSort: true, renderCell: ({ item }) => 'parts' in item ? null
            : <Observer>{() => <Sparkline values={lair.history.get()[item.id] ?? []} color={item.color}
                                          label={`${item.name}, lately`}/>}</Observer> },
        { name: 'level', heading: 'Level', width: 76, noSort: true, renderCell: ({ item }) => 'parts' in item ? null
            : <Observer>{() =>
                <m.ProgressBar value={lair.history.get()[item.id]?.at(-1) ?? 0} aria-label="Level"/>}</Observer> },
        { name: 'setting', heading: 'Muzzle', width: 70, noSort: true,
          renderCell: ({ item }) => item.id.startsWith('head') && !('parts' in item) &&
              <e.Switch id={`${head}-${item.id}`} label={`Muzzle ${item.name.toLowerCase()}`}
                        labelPlacement="none" value={{
                  get: () => muzzled.includes(item.id),
                  set: on => lair.muzzled.set(on ? [...muzzled, item.id] : muzzled.filter(id => id !== item.id)),
              }}/> },
    ];
    for (const column of columns)
        Object.assign(column, { noResize: true, headingProps: { style: rowStyle } });
    return (
        <TableConfig theme={tableTheme}>
            <c.Scroller direction="vertical" className="lair-table"
                        style={isHtml ? undefined : getStyleWithoutCss(head)}>
                <DataTable<Part | PartGroup> list={groups} columns={columns} expandedParents={expanded}
                    getChildren={row => 'parts' in row ? getShownParts(row, lair) : undefined}
                    getKey={row => row.id} selMode="noSelect"
                    itemProps={({ item }) => 'parts' in item ? { style: rowStyle } : {
                        style: rowStyle,
                        className: lair.part.get() === item.id ? 'dtbl-row-padded dtbl-selected' : undefined,
                        onClick: () => lair.part.set(item.id),
                    }}
                    tableProps={{ style: {
                        width: 400, gridTemplateColumns: columns.map(col => `${col.width}px`).join(' '),
                    } }}/>
            </c.Scroller>
        </TableConfig>
    );
});

function getShownParts(group: PartGroup, lair: LairPanelProps['lair']): Part[] {
    const search = lair.search.get().trim().toLowerCase();
    return group.parts.slice(0, group.id === 'heads' ? lair.heads.get() : undefined)
        .filter(({ name }) => name.toLowerCase().includes(search));
}

const rowStyle = { height: 40 };

const textButton = {
    variant: 'text', sx: { p: 0, minWidth: 0, textTransform: 'none', color: 'inherit', font: 'inherit' },
} as const;

/** Gets styles for DataTable for use in non-HTML heads that don't support CSS */
function getStyleWithoutCss(head: HeadName) {
    return {
        '& GridRow': { height: 40, borderBottom: 'var(--dtbl-row-border)' },
        '& .dtbl-selected': { backgroundColor: 'var(--dtbl-selected-bg)' },
        '& GridRow > Div': {
            // In a terminal, a row is one line of text and one for the border
            padding: '0 5px', height: head === 'terminal' ? 20 : 39, display: 'flex', justifyContent: 'center',
        },
    } as const;
}

/** The chosen part's chart, and under it, as far as there is room, gauges, settings and a radar. */
const Details = reactive(function Details({ head, lair, width, height }:
                                          LairPanelProps & { width: number; height: number }) {
    const part = parts.find(({ id }) => id === lair.part.get())!, history = lair.history.get();
    const values = history[part.id], reading = values[values.length - 1], innerWidth = width - 40;
    const hasGauges = height >= 380, hasRadar = innerWidth >= 340 && height >= 260;
    const gaugesHeight = hasGauges ? 80 : 0; // 40, and a terminal's blank row above and below them
    const settingsHeight = 40 * Math.max(1, Math.min(3, Math.floor((height - 120 - gaugesHeight) / 40)));
    const chartHeight = Math.max(0, Math.floor((height - 60 - gaugesHeight - settingsHeight) / 20) * 20);
    const radarWidth = Math.min(160, Math.floor(innerWidth * 0.35 / 10) * 10);
    const settings = [
        <e.NumberBox id={`${head}-temp`} label="Fire" value={lair.fireTemperature} unit={celsius}
                     min={400} max={3200} step={50}/>,
        <e.Select id={`${head}-prey`} label="Prey" value={lair.prey} list={preys}/>,
        <e.ColorSelect id={`${head}-hide`} label="Hide" value={lair.hideColor}/>,
    ].slice(0, settingsHeight / 40);
    return (
        <c.Div className="lair-details" style={{ padding: '0 20px', height: '100%' }}>
            <c.FlexRow style={{ height: 40, alignItems: 'center' }}>
                <m.Span className="lair-part" style={{ flex: '1 1 0' }}>{part.name}</m.Span>
                <m.Span className="lair-reading" style={{ color: part.color }}>
                    {part.id === 'fire' ? celsius.format(400 + 2400 * reading) : `${Math.round(100 * reading)}%`}
                </m.Span>
            </c.FlexRow>
            {chartHeight > 0 && <c.Div style={{ height: chartHeight }}>
                <Chart values={values} color={part.color} width={innerWidth} height={chartHeight}
                       label={`${part.name}: the last ${values.length} seconds`}/>
            </c.Div>}
            {hasGauges && <c.FlexRow gap={20} style={{ height: gaugesHeight, alignItems: 'center' }}>
                {(['heart', 'fire', 'stomach'] as const).map((id, i) => (
                    <c.Div key={id} style={{ flex: '1 1 0', minWidth: 0, height: 40 }}>
                        <c.Div className="lair-gauge-name" style={{ height: 20 }}>
                            {['Rage', 'Pressure', 'Hunger'][i]}
                        </c.Div>
                        <c.FlexCol gap={0} className="lair-gauge" style={{ height: 20 }}>
                            <m.ProgressBar value={history[id][history[id].length - 1]}
                                           aria-label={['Rage', 'Pressure', 'Hunger'][i]}/>
                        </c.FlexCol>
                    </c.Div>
                ))}
            </c.FlexRow>}
            <c.FlexRow gap={20} style={{ height: settingsHeight, alignItems: 'flex-start' }}>
                <c.Div style={{ flex: '1 1 0', minWidth: 0 }}>
                    {settings.map((setting, i) => <Cell key={i}>{setting}</Cell>)}
                </c.Div>
                {hasRadar && <c.Div style={{ width: radarWidth, height: settingsHeight }}>
                    <Radar intruders={lair.intruders.get()} angle={lair.radarAngle.get()} width={radarWidth}
                           height={settingsHeight}/>
                </c.Div>}
            </c.FlexRow>
        </c.Div>
    );
});
