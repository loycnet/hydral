// Signed distance functions, noise and small vector helpers for sculpting.
// A distance is negative inside. Points are three numbers; vectors are arrays.

export const { abs, min, max, sqrt, sin, cos, PI, floor, pow, hypot, exp } = Math;

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
};

/** Union that melts the two shapes together over the distance `k`. */
export const smin = (a, b, k) => {
    const h = max(k - abs(a - b), 0) / k;
    return min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

export const sphere = (x, y, z, c, r) => hypot(x - c[0], y - c[1], z - c[2]) - r;

export function ellipsoid(x, y, z, c, r) {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const k0 = hypot(px / r[0], py / r[1], pz / r[2]);
    const k1 = hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
    return k1 < 1e-9 ? -min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
}

/** A capsule whose radius goes from `ra` at `a` to `rb` at `b`. */
export function cone(x, y, z, a, b, ra, rb) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
    return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
}

/** A chain of cones through `points` ([x, y, z, radius]), melted together. */
export function chain(x, y, z, points, k = 0.05) {
    let d = 1e9;
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        d = smin(d, cone(x, y, z, a, b, a[3], b[3]), k);
    }
    return d;
}

/** Makes a function that interpolates rows of [t, ...values] smoothly (Catmull-Rom); it writes to
 *  `out`. */
export function makeProfile(rows) {
    const width = rows[0].length - 1;
    return (t, out) => {
        let i = 0;
        while (i < rows.length - 2 && t > rows[i + 1][0])
            i++;
        const a = rows[max(i - 1, 0)], b = rows[i], c = rows[i + 1], d = rows[min(i + 2, rows.length - 1)];
        const u = clamp((t - b[0]) / (c[0] - b[0])), h = c[0] - b[0];
        for (let j = 1; j <= width; j++) {
            const mb = c === a ? 0 : (c[j] - a[j]) / (c[0] - a[0]) * h, mc = (d[j] - b[j]) / (d[0] - b[0]) * h;
            const u2 = u * u, u3 = u2 * u;
            out[j - 1] = (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * mb + (3 * u2 - 2 * u3) * c[j]
                + (u3 - u2) * mc;
        }
        return out;
    };
}

export function hash(i, j = 0, k = 0) {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

/** Value noise from -1 to 1. */
export function noise(x, y, z) {
    const i = floor(x), j = floor(y), k = floor(z);
    let u = x - i, v = y - j, w = z - k;
    u = u * u * u * (u * (u * 6 - 15) + 10);
    v = v * v * v * (v * (v * 6 - 15) + 10);
    w = w * w * w * (w * (w * 6 - 15) + 10);
    const row = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
    return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
}

export function fbm(x, y, z, octaves = 4) {
    let sum = 0, a = 0.5;
    for (let i = 0; i < octaves; i++) {
        sum += a * noise(x, y, z);
        x = x * 2.03 + 17.1;
        y = y * 2.03 + 3.7;
        z = z * 2.03 + 9.2;
        a *= 0.5;
    }
    return sum;
}

/** Sharp crests where the noise crosses zero, from 0 to about 1. */
export const ridged = (x, y, z) => {
    const a = 1 - abs(noise(x, y, z)), b = 1 - abs(noise(x * 2.1 + 5, y * 2.1, z * 2.1));
    return a * a * 0.65 + b * b * 0.35;
};
