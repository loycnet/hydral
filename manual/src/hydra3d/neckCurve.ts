import { Matrix4, Quaternion, Vector3, type Vector4 } from 'three';

import { frameCount } from './skins';

const samples = 48;
const points = Array.from({ length: samples + 1 }, () => new Vector3()), lengths = new Float32Array(samples + 1);
const [tangent, before, up, side, axis] = Array.from({ length: 5 }, () => new Vector3());
const turn = new Quaternion(), roll = new Quaternion();
const rotationMatrix = new Matrix4();
const basis = { x: new Vector3(), y: new Vector3(), z: new Vector3() };

/** Writes a neck's positions, radii and rotations to `frames`, evenly along the Bezier curve
 *  through
 *  `controls`. Its back starts toward `back`, and ends toward `headUp`. Returns the length. */
export function sampleNeck(controls: Vector3[], back: Vector3, headUp: Vector3, getRadius: (s: number) => number,
    frames: Vector4[]): number {
    lengths[0] = 0;
    for (let i = 0; i <= samples; i++) {
        evaluateBezier(controls, i / samples, points[i]);
        if (i)
            lengths[i] = lengths[i - 1] + points[i].distanceTo(points[i - 1]);
    }
    const length = lengths[samples];
    let j = 0;
    for (let i = 0; i < frameCount; i++) {
        const at = i / (frameCount - 1) * length;
        while (j < samples - 1 && lengths[j + 1] < at)
            j++;
        const p = points[j], q = points[j + 1], f = (at - lengths[j]) / (lengths[j + 1] - lengths[j] || 1);
        frames[i * 2].set(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f,
            getRadius(i / (frameCount - 1)));
    }
    // Carry the back's direction along without twisting, then twist evenly to match the head
    for (let i = 0; i < frameCount; i++) {
        const a = frames[Math.max(i - 1, 0) * 2], b = frames[Math.min(i + 1, frameCount - 1) * 2];
        tangent.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
        if (i)
            up.applyQuaternion(turn.setFromUnitVectors(before, tangent));
        else
            up.copy(back);
        up.addScaledVector(tangent, -up.dot(tangent)).normalize();
        before.copy(tangent);
        setRotation(frames[i * 2 + 1], tangent, up);
    }
    axis.copy(headUp).addScaledVector(tangent, -headUp.dot(tangent)).normalize();
    side.crossVectors(up, axis);
    const twist = Math.atan2(side.dot(tangent), up.dot(axis));
    for (let i = 0; i < frameCount; i++) {
        const s = i / (frameCount - 1), frame = frames[i * 2 + 1];
        turn.set(frame.x, frame.y, frame.z, frame.w)
            .multiply(roll.setFromAxisAngle(axis.set(0, 0, 1), twist * s * s * (3 - 2 * s)));
        const last = i ? frames[i * 2 - 1] : frame;
        // Neighbors must be in the same half of the sphere, because the shader blends them
        const sign = last.x * turn.x + last.y * turn.y + last.z * turn.z + last.w * turn.w < 0 ? -1 : 1;
        frame.set(turn.x * sign, turn.y * sign, turn.z * sign, turn.w * sign);
    }
    return length;
}

/** Gets the position, rotation and radius at `s` (from 0 to 1) as the shaders do, but for the bend
 *  between points. */
export function readFrame(frames: Vector4[], s: number, position: Vector3, rotation: Quaternion): number {
    const at = Math.min(Math.max(s, 0), 1) * (frameCount - 1),
        i = Math.min(Math.floor(at), frameCount - 2), f = at - i;
    const a = frames[i * 2], b = frames[i * 2 + 2], q = frames[i * 2 + 1], r = frames[i * 2 + 3];
    position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
    rotation.set(q.x + (r.x - q.x) * f, q.y + (r.y - q.y) * f, q.z + (r.z - q.z) * f, q.w + (r.w - q.w)
        * f).normalize();
    return a.w + (b.w - a.w) * f;
}

const work = Array.from({ length: 8 }, () => new Vector3());

function evaluateBezier(controls: Vector3[], t: number, out: Vector3) {
    for (let i = 0; i < controls.length; i++)
        work[i].copy(controls[i]);
    for (let n = controls.length - 1; n > 0; n--)
        for (let i = 0; i < n; i++)
            work[i].lerp(work[i + 1], t);
    out.copy(work[0]);
}

function setRotation(out: Vector4, forward: Vector3, upward: Vector3) {
    basis.z.copy(forward);
    basis.y.copy(upward);
    basis.x.crossVectors(basis.y, basis.z);
    turn.setFromRotationMatrix(rotationMatrix.makeBasis(basis.x, basis.y, basis.z));
    out.set(turn.x, turn.y, turn.z, turn.w);
}
