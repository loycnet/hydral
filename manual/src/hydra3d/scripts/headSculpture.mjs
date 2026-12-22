// The hydra's head. It looks along +z, and the neck joins it at about z = -0.3; the snout ends at
// about z = 1.2. The jaw is sculpted open, so that the skin between the jaws exists to be
// stretched,
// and the last mask says how much each point follows the jaw.
import {
    abs, chain, clamp, cone, cos, ellipsoid, fbm, hash, makeProfile, max, min, mix, noise, pow, sin, smax, smin,
    sphere, sstep,
} from './sdf.mjs';
import { eye, eyeRadius, gaze, hinge, sculptedOpening } from '../anatomy.ts';

export const bounds = [[-0.78, -0.95, -0.72], [0.78, 0.72, 1.3]];

const openingCos = cos(sculptedOpening), openingSin = sin(sculptedOpening);

// z: half width at the lip, half width at the top, top, bottom (the lip's line)
const upper = makeProfile([
    [-0.40, 0.30, 0.26, 0.28, -0.16],
    [-0.10, 0.385, 0.33, 0.36, -0.13],
    [0.20, 0.385, 0.30, 0.37, -0.075],
    [0.45, 0.325, 0.20, 0.30, -0.045],
    [0.70, 0.255, 0.135, 0.225, -0.065],
    [0.92, 0.215, 0.12, 0.175, -0.105],
    [1.06, 0.205, 0.125, 0.165, -0.09],
    [1.15, 0.165, 0.10, 0.13, -0.05],
    [1.21, 0.09, 0.05, 0.06, -0.005],
]);
// z: half width, thickness
const lower = makeProfile([
    [-0.25, 0.33, 0.20],
    [0.05, 0.345, 0.235],
    [0.40, 0.285, 0.20],
    [0.70, 0.215, 0.165],
    [0.95, 0.175, 0.165],
    [1.06, 0.145, 0.145],
    [1.13, 0.075, 0.08],
]);
const u = [0, 0, 0, 0], l = [0, 0];

const browPoints = [[0.07, 0.235, 0.76, 0.032], [0.14, 0.285, 0.63, 0.050], [0.245, 0.330, 0.485, 0.062],
    [0.335, 0.375, 0.27, 0.066], [0.375, 0.375, 0.02, 0.05]];
// The rim of bone behind the eye, and the bags under it
const orbitPoints = [[0.325, 0.255, 0.42, 0.028], [0.385, 0.245, 0.22, 0.045], [0.40, 0.19, 0.0, 0.05]];
const bagPoints = [[0.205, 0.115, 0.64, 0.016], [0.285, 0.098, 0.575, 0.022], [0.335, 0.125, 0.47, 0.022],
    [0.355, 0.185, 0.38, 0.02]];
const cheekPoints = [[0.215, 0.045, 0.74, 0.04], [0.30, 0.085, 0.50, 0.062], [0.375, 0.05, 0.22, 0.085],
    [0.385, -0.03, -0.05, 0.10]];
const nostrilPoints = [[0.085, 0.135, 1.185, 0.012], [0.128, 0.145, 1.115, 0.03], [0.15, 0.12, 1.03, 0.012]];
const snoutRidge = [[0.095, 0.185, 1.0, 0.026], [0.118, 0.225, 0.84, 0.03], [0.10, 0.262, 0.70, 0.036]];

// Spikes of horn: base, tip and the radius at the base. Those at the back frame the face.
const spikes = [
    [[0.40, 0.10, -0.12], [0.60, 0.19, -0.42], 0.06], [[0.41, -0.02, -0.10], [0.61, 0.00, -0.36], 0.055],
    [[0.385, -0.14, -0.06], [0.545, -0.20, -0.28], 0.05], [[0.0, 0.39, 0.12], [0.0, 0.52, -0.06], 0.045],
    [[0.0, 0.38, -0.10], [0.0, 0.53, -0.30], 0.05], [[0.0, 0.335, 0.36], [0.0, 0.42, 0.24], 0.035],
    [[0.0, 0.19, 0.99], [0.0, 0.265, 0.93], 0.03], [[0.0, 0.225, 0.82], [0.0, 0.30, 0.75], 0.028],
    [[0.25, 0.375, 0.43], [0.29, 0.475, 0.31], 0.036], [[0.16, 0.315, 0.58], [0.185, 0.385, 0.49], 0.03],
    [[0.33, 0.42, 0.24], [0.395, 0.54, 0.08], 0.042], [[0.375, 0.11, 0.30], [0.455, 0.12, 0.16], 0.030],
];
const jawSpikes = [
    [[0.055, -0.235, 1.02], [0.07, -0.36, 0.98], 0.034], [[0.12, -0.24, 0.84], [0.15, -0.36, 0.77], 0.036],
    [[0.17, -0.245, 0.64], [0.215, -0.355, 0.54], 0.035], [[0.225, -0.24, 0.42], [0.285, -0.345, 0.31], 0.038],
];

const makeTeeth = (rows, side, isUpper) => rows.map(([z, length, radius, x], i) => {
    const r = n => hash(i * 7 + n, side + (isUpper ? 11 : 23));
    const len = length * mix(0.72, 1.15, r(1)), lean = (r(2) - 0.5) * 0.35, down = isUpper ? -1 : 1;
    (isUpper ? upper : lower)(z, isUpper ? u : l);
    const baseX = x ?? (isUpper ? u[0] * 0.86 : l[0] * 0.80), out = x === undefined ? 0.16 : 0.05;
    const y = isUpper ? u[3] + 0.02 : getLip(z) - 0.03;
    const z0 = z + (r(3) - 0.5) * 0.02;
    return {
        a: [baseX, y, z0],
        b: [baseX + len * out, y + down * len * 0.55, z0 + len * (0.16 + lean)],
        c: [baseX + len * out * 0.7, y + down * len, z0 + len * (lean - 0.08)],
        radius: radius * mix(0.72, 0.98, r(4)),
    };
});
const upperRows = [[1.165, 0.085, 0.017, 0.035], [1.15, 0.10, 0.02, 0.095], [1.09, 0.20, 0.033], [1.02, 0.10, 0.021],
    [0.955, 0.13, 0.024], [0.885, 0.105, 0.022], [0.81, 0.185, 0.032], [0.735, 0.115, 0.023], [0.665, 0.13, 0.024],
    [0.60, 0.10, 0.021], [0.54, 0.105, 0.021], [0.48, 0.08, 0.018], [0.42, 0.065, 0.016]];
const lowerRows = [[1.09, 0.075, 0.016, 0.03], [1.07, 0.10, 0.02, 0.082], [1.0, 0.215, 0.033], [0.93, 0.09, 0.019],
    [0.86, 0.11, 0.021], [0.79, 0.09, 0.02], [0.71, 0.15, 0.027], [0.635, 0.095, 0.02], [0.56, 0.10, 0.02],
    [0.49, 0.08, 0.018], [0.42, 0.065, 0.016]];
const teeth = [0, 1].map(side => [makeTeeth(upperRows, side, true), makeTeeth(lowerRows, side, false)]);

/** The parts at the last point that `evaluate` got. */
const part = { skin: 0, cavity: 0, gum: 0, tooth: 0, spike: 0, upper: 0, jaw: 0 };

export function field(x, y, z) {
    evaluate(x, y, z);
    return min(part.skin, part.tooth, part.spike);
}

/** [flesh, tooth, horn, how much it follows the jaw] */
export function getMasks(x, y, z) {
    evaluate(x, y, z);
    const isTooth = part.tooth < part.skin + 0.002 && part.tooth <= part.spike;
    const flesh = max(sstep(0, 0.012, part.cavity), sstep(0.010, 0.0, part.gum));
    const follows = sstep(-0.16, 0.16, part.upper - part.jaw);
    const inFront = sstep(0.12, 0.4, z);
    return [isTooth ? 0 : flesh, isTooth ? 1 : 0,
        isTooth ? 0 : sstep(0.012, -0.004, part.spike - part.skin),
        mix(follows, part.upper > part.jaw ? 1 : 0, inFront)];
}

/** How big the scales are at a skin point. */
export function getScaleRadius(x, y, z) {
    x = abs(x);
    const eyeDistance = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
    const lipDistance = min(abs(y - getLip(z)), 0.2);
    let r = mix(0.016, 0.030, sstep(0.75, -0.1, z)) * mix(0.8, 1.15, noise(x * 5, y * 5, z * 5) * 0.5 + 0.5);
    r = mix(0.009, r, sstep(0.10, 0.24, eyeDistance));
    return mix(0.017, r, z > 0.3 ? sstep(0.02, 0.10, lipDistance) : 1);
}

function getLip(z) {
    upper(z, u);
    return u[3];
}

function evaluate(x0, y0, z0) {
    const warp = 0.012 * noise(x0 * 2.3 + 7, y0 * 2.3, z0 * 2.3);
    const side = x0 < 0 ? 0 : 1, x = Math.sqrt((x0 + warp) ** 2 + 0.0002), y = y0 + warp * 0.7, z = z0;

    // The upper head
    upper(z, u);
    const [wide, narrow, top, bottom] = u, height = (top - bottom) / 2, middle = (top + bottom) / 2;
    const up = clamp((y - bottom) / (top - bottom)), w = mix(wide, narrow, up * up * 0.6 + up * 0.4);
    let head = (pow(pow(abs(x) / w, 2.7) + pow(abs(y - middle) / height, 2.7), 1 / 2.7) - 1) * min(w, height);
    head = smax(head, z - 1.2, 0.09);
    head = smin(head, ellipsoid(x, y, z, [0, 0.10, -0.06], [0.36, 0.30, 0.36]), 0.1);
    head = smin(head, ellipsoid(x, y, z, [0, 0.235, 0.27], [0.20, 0.155, 0.36]), 0.09);
    head = smin(head, chain(x, y, z, cheekPoints, 0.05), 0.05);
    head = smin(head, chain(x, y, z, orbitPoints, 0.04), 0.05);
    head = smin(head, ellipsoid(x, y, z, [0.285, -0.10, -0.04], [0.115, 0.18, 0.17]), 0.07);
    head = smax(head, -ellipsoid(x, y, z, [0.425, -0.045, 0.27], [0.075, 0.055, 0.17]), 0.06);
    head = smax(head, -ellipsoid(x, y, z, [0.42, 0.235, 0.15], [0.085, 0.085, 0.16]), 0.09);
    head = smax(head, -ellipsoid(x, y, z, [0.245, 0.15, 0.79], [0.055, 0.05, 0.17]), 0.07);
    head = smin(head, chain(x, y, z, snoutRidge, 0.03), 0.04);
    head = smax(head, -sphere(x, y, z, [eye[0] + 0.025, eye[1], eye[2] + 0.03], 0.106), 0.035);
    head = smin(head, chain(x, y, z, browPoints, 0.05), 0.06);
    head = smin(head, chain(x, y, z, bagPoints, 0.02), 0.025);
    head = smin(head, getLids(x, y, z), 0.035);
    head = smin(head, ellipsoid(x, y, z, [0.115, 0.115, 1.09], [0.075, 0.07, 0.105]), 0.05);
    head = smax(head, -chain(x, y, z, nostrilPoints, 0.02), 0.022);
    const inUpper = bottom + 0.105 * (1 - pow(clamp(x / (wide * 0.74)), 2.2)) - y;
    const palate = max((x / wide - 0.76) * wide, -inUpper, z - 1.09, 0.16 - z);

    // The jaw, in the space where it is shut
    const ry = y - hinge[1], rz = z - hinge[2];
    const jy = hinge[1] + ry * openingCos + rz * openingSin, jz = hinge[2] + rz * openingCos - ry * openingSin;
    lower(jz, l);
    const lip = getLip(clamp(jz, -0.3, 1.15)) - 0.012, [jawWidth, thickness] = l;
    const jawMiddle = lip - thickness / 2, jawUp = clamp((lip - jy) / thickness);
    const jw = jawWidth * mix(1, 0.72, jawUp * jawUp);
    let jaw = (pow(pow(abs(x) / jw, 2.6) + pow(abs(jy - jawMiddle) / (thickness / 2), 2.6), 1 / 2.6) - 1)
        * min(jw, thickness / 2);
    jaw = smax(smax(jaw, jz - 1.12, 0.07), -0.3 - jz, 0.1);
    jaw = smin(jaw, ellipsoid(x, jy, jz, [0.235, -0.235, 0.22], [0.10, 0.07, 0.24]), 0.07);
    const trough = max((x / jawWidth - 0.68) * jawWidth, lip - 0.085 - jy + 0.05 * pow(clamp(x / jawWidth), 2),
        jz - 1.0, 0.14 - jz);

    // The throat and the skin between the jaws
    const throat = chain(x, y, z, [[0, 0.02, -0.12, 0.31], [0, -0.02, -0.55, 0.30]], 0.05);
    const web = mix(0.20, 0.012, sstep(0.02, 0.40, z));
    const gullet = ellipsoid(x, y * 0.94 + z * 0.33, z, [0, -0.045, 0.27], [0.215, 0.105, 0.33]);
    const openHead = smax(head, -palate, 0.028), openJaw = smax(jaw, -trough, 0.028);
    let skin = smax(smin(smin(openHead, throat, 0.1), openJaw, web), -gullet, 0.05);
    const cavity = min(abs(palate) + max(openHead - 0.01, 0) * 9, abs(trough) + max(openJaw - 0.01, 0) * 9,
        abs(gullet));

    // Gums, teeth and spikes
    part.gum = part.tooth = part.spike = 1e9;
    if (z > 0.3 && skin < 0.3) {
        const [uppers, lowers] = teeth[side];
        for (const tooth of uppers)
            addTooth(tooth, x, y, z);
        for (const tooth of lowers)
            addTooth(tooth, x, jy, jz);
        const beside = (row, up) => Math.hypot(x - row * 0.85, up) - 0.021;
        part.gum = smin(part.gum, z < 1.1 ? beside(wide, y - bottom - 0.008) : 1, 0.03);
        part.gum = smin(part.gum, jz < 1.02 ? beside(jawWidth * 0.94, jy - lip + 0.026) : 1, 0.03);
        skin = smin(skin, part.gum, 0.02);
    }
    for (const spike of spikes)
        addSpike(spike, x, y, z);
    for (const spike of jawSpikes)
        addSpike(spike, x, jy, jz);
    skin = smin(skin, part.spike + 0.012, 0.035);

    const wrinkles = fbm(x0 * 9, y0 * 9, z0 * 5, 3) * 0.013;
    part.skin = skin + wrinkles;
    part.cavity = 0.02 - cavity;
    part.upper = head;
    part.jaw = jaw;
}

function addTooth({ a, b, c, radius }, x, y, z) {
    const d = smin(cone(x, y, z, a, b, radius, radius * 0.68), cone(x, y, z, b, c, radius * 0.68, 0.003), 0.01);
    part.tooth = min(part.tooth, d);
    part.gum = min(part.gum, sphere(x, y, z, a, radius * 1.12));
}

function addSpike([base, tip, radius], x, y, z) {
    const k = clamp(((x - base[0]) * (tip[0] - base[0]) + (y - base[1]) * (tip[1] - base[1])
        + (z - base[2]) * (tip[2] - base[2])) / ((tip[0] - base[0]) ** 2 + (tip[1] - base[1]) ** 2
        + (tip[2] - base[2]) ** 2));
    part.spike = min(part.spike, cone(x, y, z, base, tip, radius, 0.004) + 0.0035 * sin(k * 40) * (1 - k));
}

/** Two thick lids around the eyeball, slanted so that the eye frowns. */
function getLids(x, y, z) {
    const px = x - eye[0], py = y - eye[1], pz = z - eye[2], r = Math.hypot(px, py, pz);
    const across = (px * gaze[2] - pz * gaze[0]), forward = px * gaze[0] + py * gaze[1] + pz * gaze[2];
    const slanted = py - across * 0.42;
    const isOpen = max(slanted - 0.026 * (1 - pow(across / 0.082, 2)), -slanted - 0.036 * (1 - pow(across / 0.082, 2)),
        -forward);
    return smax(max(r - eyeRadius - 0.017, eyeRadius - 0.004 - r), -isOpen, 0.012);
}
