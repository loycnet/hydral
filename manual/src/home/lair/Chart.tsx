import { c, linearGradient, m, s } from '@loyc/hydral/react';

export interface ChartProps {
    /** From 0 to 1. */
    values: readonly number[];
    color: string;
    /** In pixels. */
    width: number;
    height: number;
    label: string;
}

/** A chart of the last measurements, or in a terminal, one of block characters. */
export function Chart(p: ChartProps) {
    const { values, color, width, height } = p;
    const toX = (i: number) => i * width / (values.length - 1), toY = (value: number) => height - 4 - value * (height - 12);
    const line = values.map((value, i) => `${toX(i).toFixed(1)},${toY(value).toFixed(1)}`).join(' ');
    return (
        <m.Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-label={p.label}
               fallback={<BlockChart {...p}/>}>
            {[0.25, 0.5, 0.75].map(value =>
                <s.Line key={value} x1={0} x2={width} y1={toY(value)} y2={toY(value)}
                        stroke="#8a8f98" strokeOpacity={0.3} strokeDasharray="2 5"/>)}
            <s.Rect x={0} y={0} width={width} height={toY(0.85)} fill="#e0402f" fillOpacity={0.09}/>
            <s.Polygon points={`0,${height} ${line} ${width},${height}`}
                       fill={linearGradient(`${color}08`, `${color}88`)}/>
            <s.Polyline points={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round"/>
            <s.Circle cx={width - 5} cy={toY(values[values.length - 1])} r={4.5} fill={color}/>
        </m.Svg>
    );
}

/** The same chart in characters of 10 by 20 pixels. */
function BlockChart({ values, color, width, height }: ChartProps) {
    const rows = Math.floor(height / 20), columns = Math.floor(width / 10);
    const levels = Array.from({ length: columns }, (_, x) =>
        Math.round(values[Math.floor(x * values.length / columns)] * rows * 8));
    return (
        <c.Div>
            {Array.from({ length: rows }, (_, row) => {
                const floor = (rows - 1 - row) * 8;
                return (
                    <c.Div key={row} style={{ whiteSpace: 'pre', color: darken(color, 1 - 0.6 * row / rows) }}>
                        {levels.map(level => ' ▁▂▃▄▅▆▇█'[Math.max(0, Math.min(8, level - floor))]).join('')}
                    </c.Div>
                );
            })}
        </c.Div>
    );
}

/** Multiplies a #rrggbb color's brightness. */
function darken(color: string, factor: number): string {
    const channels = [1, 3, 5].map(i => Math.round(parseInt(color.slice(i, i + 2), 16) * factor));
    return '#' + channels.map(channel => channel.toString(16).padStart(2, '0')).join('');
}

/** A small chart for a cell of a table. */
export function Sparkline({ values, color, label }: Pick<ChartProps, 'values' | 'color' | 'label'>) {
    const last = values.slice(-10);
    const points = last.map((value, i) => `${i * 10 + 1},${21 - value * 19}`).join(' ');
    return (
        <m.Svg width={94} height={22} viewBox="0 0 94 22" aria-label={label}
               fallback={<m.Span style={{ color }}>
                   {last.slice(-9).map(value => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(value * 8))]).join('')}
               </m.Span>}>
            <s.Polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"/>
        </m.Svg>
    );
}
