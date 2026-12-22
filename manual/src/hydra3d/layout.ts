import { type PerspectiveCamera, Vector3 } from 'three';

import type { HydraFraming, Rect } from './types';

/** Where a head goes in the frame: from -1 to 1 across and up, and its size or depth. */
export type Slot = [across: number, up: number, size: number];

// The slots for each new head, in a tall frame and in a wide one. On the first page the third
// number is how far the head leans forward, in the scene's units; on the second it is the head's
// width, as a part of the frame's smaller side.
const raisedTall: Slot[] = [[0.08, 0.34, 2.3], [-0.56, 0.04, 2.0], [0.66, 0.10, 1.8], [-0.66, 0.60, 0.6],
    [0.60, 0.66, 0.3], [-0.06, 0.84, -0.2], [-0.74, -0.42, 2.2], [0.80, -0.38, 2.0], [0.26, 0.98, -1.2]];
const raisedWide: Slot[] = [[0.02, 0.42, 2.0], [-0.42, 0.20, 1.5], [0.44, 0.26, 1.4], [-0.72, 0.52, 0.5],
    [0.74, 0.56, 0.4], [-0.24, 0.74, 0.0], [0.28, 0.80, -0.1], [-0.86, 0.04, 1.3], [0.88, 0.04, 1.2]];
const loweredTall: Slot[] = [[0.10, 0.12, 0.53], [-0.52, 0.48, 0.37], [0.56, 0.54, 0.35], [-0.66, -0.10, 0.27],
    [0.72, -0.02, 0.26], [0.0, 0.76, 0.27], [-0.78, 0.82, 0.22], [0.78, 0.86, 0.22], [0.42, -0.36, 0.20]];
const loweredWide: Slot[] = [[0.0, 0.02, 0.62], [-0.48, 0.22, 0.44], [0.50, 0.28, 0.42], [-0.80, -0.12, 0.33],
    [0.82, -0.06, 0.32], [-0.24, 0.66, 0.27], [0.26, 0.70, 0.27], [-0.84, 0.58, 0.24], [0.86, 0.62, 0.24]];
/** How large the heads are on the second page, by their number: fewer are larger, except that a tall
 *  frame has no room for that beside the front head. */
const sizesTall = [1.35, 0.95, 0.84, 0.9, 0.94, 0.92, 0.88, 0.86, 0.84];
const sizesWide = [1.35, 1.2, 1.08, 1.0, 0.96, 0.92, 0.88, 0.86, 0.84];
/** How much lower the front head is in a tall frame with few others. */
const frontHeadDrops = [0, 0.16, 0.24, 0.14, 0.05, 0, 0, 0, 0];

export const getRaisedSlot = (i: number, aspect: number) => blend(raisedTall[i], raisedWide[i], aspect);

export function getLoweredSlot(i: number, count: number, aspect: number): Slot {
    const [across, up, size] = blend(loweredTall[i], loweredWide[i], aspect), wideness = getWideness(aspect);
    const drop = i ? 0 : frontHeadDrops[count - 1] * (1 - wideness);
    return [across, up - drop, size * mix(sizesTall[count - 1], sizesWide[count - 1], wideness)];
}

function blend(tall: Slot, wide: Slot, aspect: number): Slot {
    return tall.map((v, i) => mix(v, wide[i], getWideness(aspect))) as Slot;
}

/** From 0 for a tall frame to 1 for a wide one. */
const getWideness = (aspect: number) => Math.min(1, Math.max(0, (aspect - 0.7) / 0.6));

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface View {
    position: Vector3;
    target: Vector3;
    /** What must fit in the frame, in units, at the distance of `target`. */
    width: number;
    height: number;
}
const first: View = { position: new Vector3(0.5, 2.3, 12.5), target: new Vector3(0, 6.9, 0.6), width: 4.9,
    height: 6.6 };
const second: View = { position: new Vector3(0.5, 2.7, 9.2), target: new Vector3(0.05, 1.75, 0), width: 4.4,
    height: 5.0 };

/** The camera at some progress, and the frame's half width and height as tangents from its axis.
 */
export interface Framed {
    aspect: number;
    tanX: number;
    tanY: number;
}

/** Aims `camera` so that the view from one of the pages, or between them, fits the page's frame.
 */
export function frameCamera(camera: PerspectiveCamera, framing: HydraFraming, progress: number,
    viewportAspect: number): Framed {
    const mixPages = (a: number, b: number) => mix(a, b, progress);
    const mixRect = (name: keyof Rect) => mixPages(framing.first[name], framing.second[name]);
    const width = mixRect('width'), height = mixRect('height');
    camera.position.lerpVectors(first.position, second.position, progress);
    const target = new Vector3().lerpVectors(first.target, second.target, progress);
    camera.lookAt(target);
    const distance = camera.position.distanceTo(target);
    // The tangent of half the viewport's height
    const tan = Math.max(mixPages(first.height, second.height) / height,
        mixPages(first.width, second.width) / width / viewportAspect)
        / 2 / distance;
    // In a narrow frame the hydra doesn't fill the height, so on the first page it goes to the top
    const spare = 1 - mixPages(first.height, second.height) / (2 * tan * distance * height);
    const centerX = 2 * (mixRect('x') + width / 2) - 1;
    const centerY = 1 - 2 * (mixRect('y') + height / 2) + spare * height * 0.8 * (1 - progress);
    const near = 0.3, far = 90, x = tan * viewportAspect * near, y = tan * near;
    camera.projectionMatrix.makePerspective(-x * (1 + centerX), x * (1 - centerX), y * (1 - centerY), -y
        * (1 + centerY),
        near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.near = near;
    camera.far = far;
    camera.updateMatrixWorld();
    const tanX = tan * viewportAspect * width, tanY = tan * height;
    return { aspect: tanX / tanY, tanX, tanY };
}

/** The point that a camera sees at a place of its frame, `depth` units ahead. */
export function unproject(camera: PerspectiveCamera, { tanX, tanY }: Framed, across: number, up: number, depth: number,
    out: Vector3): Vector3 {
    return out.set(across * tanX * depth, up * tanY * depth, -depth).applyMatrix4(camera.matrixWorld);
}
