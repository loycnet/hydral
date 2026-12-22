// Geometry for drawing necks and tails: curves as lists of points, and shapes of varying width
// along them.

export interface Point {
    x: number;
    y: number;
}

/** Gets `count` + 1 points of a cubic Bézier curve. */
export function sampleBezier(a: Point, b: Point, c: Point, d: Point, count: number): Point[] {
    return Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count, u = 1 - t;
        const mix = (axis: 'x' | 'y') =>
            u ** 3 * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis];
        return { x: mix('x'), y: mix('y') };
    });
}

/** Gets points of a smooth curve through `knots` (a Catmull-Rom spline), `perKnot` for each. */
export function sampleSpline(knots: Point[], perKnot: number): Point[] {
    const at = (i: number) => knots[Math.max(0, Math.min(knots.length - 1, i))];
    const pieces = knots.slice(1).map((end, i) => {
        const start = knots[i], before = at(i - 1), after = at(i + 2);
        return sampleBezier(start,
            { x: start.x + (end.x - before.x) / 6, y: start.y + (end.y - before.y) / 6 },
            { x: end.x - (after.x - start.x) / 6, y: end.y - (after.y - start.y) / 6 },
            end, perKnot).slice(1);
    });
    return [knots[0], ...pieces.flat()];
}

/** Gets the edges of a ribbon along `points`, whose half width depends on `t`, from 0 to 1. */
export function getEdges(points: Point[], getHalfWidth: (t: number) => number): { left: Point[]; right: Point[] } {
    const move = (sign: number) => points.map(({ x, y }, i) => {
        const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
        const dx = after.x - before.x, dy = after.y - before.y;
        const distance = sign * getHalfWidth(i / (points.length - 1)) / (Math.hypot(dx, dy) || 1);
        return { x: x + dy * distance, y: y - dx * distance };
    });
    return { left: move(1), right: move(-1) };
}

/** Draws the ribbon as a closed path. */
export function drawRibbon(points: Point[], getHalfWidth: (t: number) => number): string {
    const { left, right } = getEdges(points, getHalfWidth);
    return toPath([...left, ...right.reverse()]) + 'Z';
}

export function toPath(points: Point[]): string {
    return points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
}
