// Covers a mesh with scales of varying size: scatters centers on its skin, no closer than the
// sculpture's `getScaleRadius`, and raises every vertex by its place in the scale around it.
import { abs, clamp, floor, hash, hypot, max, mix, sstep } from './sdf.mjs';

/** Gets a height, a crease (0 between scales, 1 on them) and a random number of the scale, per
 *  vertex. */
export function addScales(positions, normals, indices, masks,
    { getScaleRadius, hasPlates, getFlow = () => [0, -0.25, -1] }) {
    const count = positions.length / 3, cell = 0.06 * (positions.reduce((a, b) => max(a, b), 0) > 2 ? 4 : 1);
    const centers = [], grid = new Map();
    const order = Uint32Array.from({ length: count }, (_, i) => i).sort((a, b) => hash(a, 5) - hash(b, 5));
    for (const i of order) {
        const [flesh, tooth, horn, plate] = masks[i];
        if (flesh + tooth + horn + (hasPlates ? plate : 0) < 0.3) {
            const p = positions.subarray(i * 3, i * 3 + 3), r = getScaleRadius(...p);
            if (!someNear(p, c => hypot(p[0] - c.p[0], p[1] - c.p[1], p[2] - c.p[2]) < (r + c.r) * 0.86)) {
                const center = { p, r, id: hash(i, 9), flow: getTangent(getFlow(...p),
                    normals.subarray(i * 3, i * 3 + 3)) };
                const key = getKey(p[0], p[1], p[2]);
                grid.get(key)?.push(center) ?? grid.set(key, [center]);
                centers.push(center);
            }
        }
    }
    console.log(`${centers.length} scales`);
    const heights = new Float32Array(count), creases = new Float32Array(count).fill(1), ids = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        const [flesh, tooth, horn, plate] = masks[i], p = positions.subarray(i * 3, i * 3 + 3);
        let first = 9, second = 9, nearest;
        someNear(p, c => {
            const x = p[0] - c.p[0], y = p[1] - c.p[1], z = p[2] - c.p[2];
            const along = x * c.flow[0] + y * c.flow[1] + z * c.flow[2];
            const across = Math.sqrt(max(0, x * x + y * y + z * z - along * along));
            // Longer than wide, and pointed at the back
            const d = hypot(along * 0.86, across * (1.1 + 0.25 * clamp(along / c.r, -1, 1))) / c.r;
            if (d < first) {
                second = first;
                first = d;
                nearest = { c, along: along / c.r, across: across / c.r };
            } else if (d < second)
                second = d;
            return false;
        });
        if (nearest) {
            const bare = clamp(1 - (flesh + tooth + horn + (hasPlates ? plate : 0)) * 1.6),
                { c, along, across } = nearest;
            const border = clamp((second - first) / 0.55), dome = Math.sqrt(1 - (1 - border) ** 2);
            const keel = max(0, 1 - across * 3.2) * sstep(0.028, 0.05, c.r) * 0.10;
            heights[i] = c.r * bare * (0.30 * dome + 0.16 * along * dome + keel * dome - 0.17
                + (c.id - 0.5) * 0.14);
            creases[i] = mix(1, sstep(0.0, 0.5, border), bare);
            ids[i] = c.id;
        }
    }
    return { heights, creases, ids };

    function someNear(p, test) {
        const [x, y, z] = [p[0], p[1], p[2]].map(v => floor(v / cell));
        for (let k = z - 2; k <= z + 2; k++)
            for (let j = y - 2; j <= y + 2; j++)
                for (let i = x - 2; i <= x + 2; i++) {
                    const list = grid.get((i + 512) * 1048576 + (j + 512) * 1024 + k + 512);
                    if (list)
                        for (const c of list)
                            if (test(c))
                                return true;
                }
        return false;
    }

    function getKey(...p) {
        const [x, y, z] = p.map(v => floor(v / cell) + 512);
        return x * 1048576 + y * 1024 + z;
    }
}

function getTangent(v, n) {
    const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], t = [v[0] - n[0] * d, v[1] - n[1] * d, v[2] - n[2] * d];
    const l = abs(d) > 0.999 * hypot(...v) ? 1 : hypot(...t);
    return t.map(c => c / l);
}
