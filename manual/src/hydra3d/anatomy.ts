// Measurements that the sculptures (scripts/*.mjs, which Node runs with the types stripped) and
// the
// scene share. Heads look along +z from the end of the neck; lengths are in units of about a
// meter.

export type Triple = [x: number, y: number, z: number];

/** The axis that the jaw turns around. */
export const hinge: Triple = [0, -0.07, 0.02];
/** How far the jaw is open in the sculpture, in radians. */
export const sculptedOpening = 0.46;
/** The left eye's center; the right one mirrors it. */
export const eye: Triple = [0.240, 0.214, 0.505];
export const eyeRadius = 0.078;
/** Where the left eye looks. */
export const gaze: Triple = [0.46, 0.05, 0.886];

/** Where a head joins its neck, in the head's space. */
export const neckJoint: Triple = [0, 0, -0.3];
export const neckRadius = 0.325;
/** Where the necks grow from the shoulders, in the order in which they do. */
export const roots: Triple[] = [[0.05, 4.1, 0.75], [-0.62, 4.0, 0.6], [0.66, 4.0, 0.55], [-1.0, 3.8, 0.05],
    [1.02, 3.8, 0.05],
    [-0.05, 4.2, -0.15], [-1.15, 3.4, 0.6], [1.17, 3.4, 0.6], [-0.5, 4.05, -0.6]];
/** The way that a neck leaves the shoulders at a root. */
export const getRise = ([x, , z]: Triple): Triple => [x * 0.55, 1, 0.1 + z * 0.35];
