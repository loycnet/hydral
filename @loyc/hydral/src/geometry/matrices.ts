import type { Matrix2D } from '../all-purpose/geometry.js';

/** A point in a two-dimensional coordinate system. */
export type Point = { x: number; y: number };

/** A rectangle with its top-left corner and dimensions in the same coordinate system. */
export type Bounds = Point & { width: number; height: number };

/** Makes the matrix that maps viewBox coordinates into `area`, the surface's box in client
 *  coordinates, as the surface's `viewBox` and `preserveAspectRatio` do (for heads without a
 *  browser's `getScreenCTM()`). Without a valid viewBox, the matrix only moves to the area. */
export function getViewBoxMatrix(area: Bounds, viewBox?: string, preserveAspectRatio = 'xMidYMid meet')
    : Matrix2D {
    const [minX, minY, width, height] = viewBox?.trim().split(/[\s,]+/).map(Number) ?? [];
    if (!(width > 0 && height > 0))
        return makeMatrix(1, 0, 0, 1, area.x, area.y);
    let sx = area.width / width, sy = area.height / height;
    const [align, meetOrSlice] = preserveAspectRatio.trim().split(/\s+/);
    if (align !== 'none')
        sx = sy = meetOrSlice === 'slice' ? Math.max(sx, sy) : Math.min(sx, sy);
    const alignX = align?.match(/^x(Min|Mid|Max)/)?.[1], alignY = align?.match(/Y(Min|Mid|Max)$/)?.[1];
    const tx = area.x - minX * sx + (area.width - width * sx) * fractions[alignX ?? 'Mid'];
    const ty = area.y - minY * sy + (area.height - height * sy) * fractions[alignY ?? 'Mid'];
    return makeMatrix(sx, 0, 0, sy, tx, ty);
}

const fractions: Record<string, number> = { Min: 0, Mid: 0.5, Max: 1 };

/** Makes the affine matrix [a c e; b d f; 0 0 1], with inversion and point conversion. */
export function makeMatrix(a: number, b: number, c: number, d: number, e: number, f: number): Matrix2D {
    return {
        a, b, c, d, e, f,
        inverse() {
            const det = a * d - b * c;
            return makeMatrix(d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det);
        },
        transformPoint: ({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f }),
    };
}

/** Reports whether a point lies inside a nonempty rectangle, including its edges. */
export function inBounds({ x, y }: Point, box?: Bounds) {
    return box && box.width > 0 && box.height > 0 &&
        x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/** Converts a parent point to local coordinates by undoing each SVG transform in list order. */
export function toLocal(point: Point, transform?: string): Point | undefined {
    if (!transform)
        return point;
    let { x, y } = point;
    for (const match of transform.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
        const [a, b, c, d, e, f] = match[2].trim().split(/[\s,]+/).map(Number);
        const angle = a * Math.PI / 180;
        switch (match[1]) {
            case 'translate':
                x -= a;
                y -= b ?? 0;
                break;
            case 'scale':
                x /= a;
                y /= b ?? a;
                break;
            case 'rotate': {
                const cx = b ?? 0, cy = c ?? 0, cos = Math.cos(angle), sin = Math.sin(angle);
                const dx = x - cx, dy = y - cy;
                x = cx + dx * cos + dy * sin;
                y = cy - dx * sin + dy * cos;
                break;
            }
            case 'skewX':
                x -= y * Math.tan(angle);
                break;
            case 'skewY':
                y -= x * Math.tan(angle);
                break;
            case 'matrix': {
                const det = a * d - b * c, dx = x - e, dy = y - f;
                x = (d * dx - c * dy) / det;
                y = (a * dy - b * dx) / det;
                break;
            }
        }
    }
    if (Number.isFinite(x) && Number.isFinite(y))
        return { x, y };
}
