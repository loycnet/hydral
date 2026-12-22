// The hydra's body: shoulders, chest, four legs and the tail, standing on y = 0 and facing +z.
// The necks grow from the hump at about y = 4; see ../anatomy.ts.
import { abs, chain, clamp, cone, ellipsoid, fbm, max, min, mix, noise, sin, smax, smin, sstep } from './sdf.mjs';
import { getRise, roots } from '../anatomy.ts';

/** Whether the fourth mask is of belly plates, which have no scales. */
export const hasPlates = true;
export const bounds = [[-2.9, -0.35, -4.4], [3.5, 5.3, 3.2]];

const tail = [[0, 1.75, -2.6, 0.85], [0.5, 1.05, -3.5, 0.62], [1.7, 0.58, -3.75, 0.52], [2.6, 0.45, -2.9, 0.44],
    [2.85, 0.38, -1.6, 0.38], [2.8, 0.33, -0.3, 0.33], [2.55, 0.27, 0.9, 0.27], [1.95, 0.22, 1.85, 0.22],
    [1.05, 0.18, 2.3, 0.17], [0.2, 0.14, 2.3, 0.125], [-0.45, 0.11, 2.0, 0.085], [-0.8, 0.13, 1.6, 0.05],
    [-0.85, 0.2, 1.3, 0.02]];
const foreleg = [[1.0, 3.05, 0.35, 0.72], [1.5, 2.5, 0.2, 0.60], [1.72, 1.75, -0.1, 0.42], [1.6, 1.05, 0.25, 0.32],
    [1.48, 0.45, 0.62, 0.27], [1.5, 0.26, 0.95, 0.30]];
const hindleg = [[1.0, 2.1, -2.2, 0.85], [1.55, 1.75, -1.5, 0.62], [1.75, 1.2, -1.25, 0.42], [1.65, 0.6, -1.95, 0.28],
    [1.7, 0.3, -1.6, 0.29]];

// Spurs of horn on the shoulders and elbows: base, tip and the radius at the base
const spurs = [[[1.10, 3.62, 0.35], [1.62, 4.35, 0.05], 0.15], [[1.45, 3.45, 0.45], [2.12, 3.92, 0.25], 0.13],
    [[1.62, 3.10, 0.40], [2.22, 3.32, 0.30], 0.11], [[1.70, 2.72, 0.35], [2.16, 2.76, 0.25], 0.085],
    [[1.35, 3.40, -0.20], [1.85, 4.0, -0.55], 0.13], [[1.85, 1.80, -0.25], [2.12, 2.05, -0.85], 0.11],
    [[1.70, 0.95, 0.05], [1.92, 1.02, -0.30], 0.06]];

const makeToes = (x, z, spread, scale) => spread.map(angle => {
    const dx = Math.sin(angle), dz = Math.cos(angle), at = (d, y, r) => [x + dx * d * scale, y * scale, z + dz * d
        * scale, r * scale];
    return {
        toe: [at(0, 0.26, 0.2), at(0.34, 0.30, 0.155), at(0.62, 0.17, 0.135)],
        claw: [at(0.66, 0.22, 0.095), at(0.86, 0.24, 0.07), at(1.06, 0.04, 0.008)],
    };
});
const toes = [...makeToes(1.5, 0.98, [-0.75, -0.2, 0.3, 0.95], 1), ...makeToes(1.7, -1.6, [-0.5, 0, 0.55], 0.95)];

// Muscular stumps that the necks grow from
const stumps = roots.map(root => {
    const rise = getRise(root), at = k => root.map((v, i) => v + rise[i] * k);
    return [at(-0.75), at(0.22)];
});

const part = { skin: 0, claw: 0, belly: 0 };

export function field(x, y, z) {
    evaluate(x, y, z);
    return min(part.skin, part.claw);
}

/** [flesh, tooth, horn, belly plates] */
export function getMasks(x, y, z) {
    evaluate(x, y, z);
    return [0, 0, sstep(0.03, -0.01, part.claw - part.skin), part.belly];
}

export function getScaleRadius(x, y, z) {
    const tailward = sstep(-2.8, -3.4, z) + sstep(2.3, 2.5, x) + (y < 0.45 && z > 1.5 ? sstep(1.7, 2.0, z) : 0);
    const r = mix(0.045, 0.10, sstep(0.4, 3.2, y)) * mix(0.8, 1.2, noise(x * 1.7, y * 1.7, z * 1.7) * 0.5 + 0.5);
    return mix(r, 0.075, clamp(tailward));
}

export const getFlow = (x, y, z) => z > 0.4 || y < 1.4 ? [0.1 * Math.sign(x), -1, -0.3] : [0.1 * Math.sign(x), -0.6,
    -1];

function evaluate(x0, y0, z0) {
    const warp = 0.06 * noise(x0 * 0.7, y0 * 0.7, z0 * 0.7), side = x0 < 0 ? -1 : 1;
    const x = Math.sqrt((x0 + warp) ** 2 + 0.002), y = y0, z = z0 + warp * (side > 0 ? 1 : -1);

    let d = ellipsoid(x, y, z, [0, 2.95, 0.15], [1.2, 1.35, 1.05]);
    d = smin(d, ellipsoid(x, y, z, [0, 2.35, -1.1], [1.15, 1.15, 1.6]), 0.4);
    d = smin(d, ellipsoid(x, y, z, [0, 2.2, -2.3], [0.95, 1.05, 0.95]), 0.4);
    d = smin(d, ellipsoid(x, y, z, [0, 3.75, 0.1], [1.0, 0.70, 0.8]), 0.45);
    d = smin(d, ellipsoid(x, y, z, [1.28, 3.05, 0.3], [0.58, 0.78, 0.66]), 0.14);
    let stump = 1e9;
    if (y > 2.4)
        for (const [from, to] of stumps)
            stump = smin(stump, cone(x0, y, z0, from, to, 0.62, 0.43), 0.09);
    d = smin(d, stump, 0.22);
    // Collarbones, breast muscles and ribs
    d = smin(d, cone(x, y, z, [0.15, 3.55, 1.0], [1.15, 3.85, 0.55], 0.12, 0.2), 0.2);
    d = smin(d, ellipsoid(x, y, z, [0.52, 3.05, 0.88], [0.5, 0.52, 0.34]), 0.16);
    d += 0.05 * sin(y * 9 + z * 4) * sstep(-0.1, -0.5, z) * sstep(-2, -1.4, z) * sstep(0.7, 1, x);

    // The belly's plates: broad bands that overlap downwards
    const inBelly = sstep(0.72, 0.6, x + 0.05 * sin(y * 21)) * sstep(-0.1, 0.4, z) * sstep(3.7, 3.4, y);
    const band = y * 3.1 + x * x * 0.7, f = band - Math.floor(band);
    d -= inBelly * (0.075 * (1 - f) * sstep(0, 0.12, f) - 0.015);

    const legs = smin(chain(x, y, z, foreleg, 0.12), chain(x, y, z, hindleg, 0.12), 0.05);
    d = smin(d, legs, 0.3);
    // Muscle and tendon along the limbs
    d = smin(d, cone(x, y, z, [1.62, 2.9, 0.55], [1.78, 2.0, 0.2], 0.26, 0.1), 0.12);
    d = smin(d, cone(x, y, z, [1.75, 1.6, 0.12], [1.5, 0.5, 0.78], 0.13, 0.07), 0.08);
    d = smin(d, chain(x0, y, z0, tail, 0.12), 0.35);

    part.claw = 1e9;
    if (y < 0.9) {
        let foot = 1e9;
        for (const { toe, claw } of toes) {
            foot = smin(foot, chain(x, y, z, toe, 0.05), 0.05);
            part.claw = min(part.claw, chain(x, y, z, claw, 0.03));
        }
        d = smin(d, foot, 0.1);
        d = smin(d, part.claw + 0.03, 0.05);
    }
    for (const [base, tip, radius] of spurs) {
        const spur = cone(x, y, z, base, tip, radius, 0.006);
        part.claw = min(part.claw, spur + 0.006 * sin((y + x) * 34));
        d = smin(d, spur + 0.045, 0.13);
    }
    // Folds where the limbs meet the trunk, and loose skin everywhere
    d += fbm(x0 * 1.6, y0 * 2.6, z0 * 1.6, 4) * 0.075;
    part.skin = smax(d, -0.12 - y, 0.05);
    part.belly = inBelly;
}
