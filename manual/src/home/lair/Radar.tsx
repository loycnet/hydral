import { c, m, s } from '@loyc/hydral/react';

import type { Intruder } from './lairState';

export interface RadarProps {
    intruders: readonly Intruder[];
    /** The direction of the beam, in degrees. */
    angle: number;
    /** In pixels. */
    width: number;
    height: number;
}

const beamColor = '#45c98a', intruderColor = '#ff5a45';

/** Shows who is near the lair, which is in the middle, or in a terminal, a map of characters. */
export function Radar(p: RadarProps) {
    const { intruders, angle, width, height } = p;
    const centerX = width / 2, centerY = height / 2, radius = Math.min(centerX, centerY) - 3;
    const getPlace = (angle: number, distance: number) => {
        const radians = angle * Math.PI / 180;
        return { x: centerX + Math.cos(radians) * radius * distance, y: centerY + Math.sin(radians) * radius * distance };
    };
    const beam = [-40, -20, 0].map(offset => getPlace(angle + offset, 1));
    return (
        <m.Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}
               aria-label={`Radar: ${intruders.length} intruders`} fallback={<CharacterRadar {...p}/>}>
            {[1, 0.66, 0.33].map(size =>
                <s.Circle key={size} cx={centerX} cy={centerY} r={radius * size} fill={beamColor} fillOpacity={0.05}
                          stroke={beamColor} strokeOpacity={0.45}/>)}
            {beam.slice(1).map(({ x, y }, i) =>
                <s.Path key={i} d={`M${centerX} ${centerY}L${beam[i].x} ${beam[i].y}A${radius} ${radius} 0 0 1 ${x} ${y}Z`}
                        fill={beamColor} fillOpacity={0.14 + 0.2 * i}/>)}
            {intruders.map(({ id, angle, distance }) => {
                const { x, y } = getPlace(angle, distance);
                return <s.Circle key={id} cx={x} cy={y} r={4} fill={intruderColor}/>;
            })}
            <s.Circle cx={centerX} cy={centerY} r={3} fill={beamColor}/>
        </m.Svg>
    );
}

function CharacterRadar({ intruders, angle, width, height }: RadarProps) {
    const columns = Math.floor(width / 10), rows = Math.floor(height / 20), centerX = (columns - 1) / 2, centerY = (rows - 1) / 2;
    const seen = new Set(intruders.map(intruder => {
        const radians = intruder.angle * Math.PI / 180, distance = intruder.distance * centerY;
        return `${Math.round(centerX + 2 * Math.cos(radians) * distance)},${Math.round(centerY + Math.sin(radians) * distance)}`;
    }));
    return (
        <c.Div>
            {Array.from({ length: rows }, (_, y) => (
                <c.Div key={y} style={{ whiteSpace: 'pre' }}>
                    {Array.from({ length: columns }, (_, x) => {
                        const dx = (x - centerX) / 2, dy = y - centerY, distance = Math.hypot(dx, dy);
                        const behindBeam = (angle - Math.atan2(dy, dx) * 180 / Math.PI + 720) % 360;
                        const isIntruder = seen.has(`${x},${y}`);
                        const character = isIntruder ? '●' : distance > centerY + 0.3 ? ' ' : behindBeam < 40 ? '▒' : '·';
                        return <m.Span key={x} style={{ color: isIntruder ? intruderColor : beamColor }}>{character}</m.Span>;
                    })}
                </c.Div>
            ))}
        </c.Div>
    );
}
