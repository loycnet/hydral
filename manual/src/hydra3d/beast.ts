import {
    type BufferGeometry, Color, Group, type IUniform, Matrix4, Mesh, type PerspectiveCamera,
    Quaternion, Vector3,
    Vector4,
} from 'three';

import { getRise, neckJoint, neckRadius, roots, type Triple } from './anatomy';
import type { BakedTextures } from './bakeTextures';
import { type Framed, getLoweredSlot, getRaisedSlot, unproject } from './layout';
import { type Atmosphere, makeDepthMaterial, makeMaterial, type ShaderParts } from './materials';
import { sampleNeck } from './neckCurve';
import {
    addEyes, closeLids, type Eyes, type EyeUniforms, fastenGlsl, getDroolParts, getTongueParts, makeDrool,
    makeEyeMaterial, makeGeometry,
    makeHornMaterial, makeHorns, makeSpines, makeTongue,
} from './parts';
import type { Sculpture } from './readMesh';
import { type BeastUniforms, bulbCount, frameCount, makeBodyParts, makeHeadParts, makeNeckParts } from './skins';
import type { HydraSceneState } from './types';

/** One head with its neck. */
export interface Head {
    index: number;
    group: Group;
    neck: Group;
    /** Everything of this head, for the scene. */
    objects: Group;
    uniforms: BeastUniforms;
    frames: Vector4[];
    eyes: Eyes;
    eyeUniforms: EyeUniforms;
    tongue: IUniform<number>;
    drool: IUniform<number>;
    skull: Mesh;
    /** Whether it is one of the hydra's heads now; if not, it has been cut off or never grew. */
    isAlive: boolean;
    /** Its place among the heads (see layout.ts), and where its neck grows from the shoulders. */
    slot: number;
    root: Triple;
    /** From 0 (not grown) to 1; the length of the stump after the head was cut off. */
    growth: number;
    /** Its fall after it was cut off. */
    fall?: Fall;
    /** The damped progress, and its speed. */
    progress: number;
    speed: number;
    /** Whether it takes its slot at once, since it just started to grow. */
    isNew: boolean;
    /** The damped slots. */
    raised: Vector3;
    lowered: Vector3;
    /** How much of its fire it breathes, from 0 to 1. */
    fire: number;
    jaw: number;
    lids: number;
    /** Where the mouth is and looks, in the world. */
    mouth: Vector3;
    forward: Vector3;
}

interface Fall {
    age: number;
    /** How large its motion is, so that a near head doesn't leave the view at once. */
    pace: number;
    velocity: Vector3;
    axis: Vector3;
    /** In radians per second. */
    spin: number;
    position: Vector3;
    pose: Quaternion;
    scale: Vector3;
}

export interface Beast {
    group: Group;
    heads: Head[];
    /** Moves everything to time `time`; `step` is in seconds, or Infinity to skip all transitions.
     */
    move(time: number, step: number, input: BeastInput): void;
    dispose(): void;
}

export interface BeastInput {
    /** The least detailed that the nearest head may be: 0 is the finest. */
    coarseness: number;
    state: HydraSceneState;
    progress: number;
    camera: PerspectiveCamera;
    framed: Framed;
    /** The pointer in the viewport, from -1 to 1, or undefined if there is none. */
    pointer?: { x: number; y: number };
}

/** Pigment, scars' seed, snout length; then the head's width, height and size. */
const kinds: [Vector4, Vector3][] = [
    [new Vector4(0.0, 0.31, 0.0), new Vector3(1.0, 1.0, 1.0)],
    [new Vector4(0.10, 1.73, 0.16), new Vector3(0.92, 0.96, 1.0)],
    [new Vector4(-0.10, 2.91, -0.12), new Vector3(1.09, 1.03, 0.95)],
    [new Vector4(0.05, 4.17, 0.08), new Vector3(0.97, 1.06, 0.92)],
    [new Vector4(-0.05, 5.53, -0.05), new Vector3(1.05, 0.94, 1.0)],
    [new Vector4(0.14, 6.77, 0.2), new Vector3(0.90, 1.0, 0.95)],
    [new Vector4(-0.12, 7.39, 0.0), new Vector3(1.0, 1.0, 0.9)],
    [new Vector4(0.02, 8.61, 0.1), new Vector3(0.95, 1.0, 0.9)],
    [new Vector4(0.08, 9.23, -0.1), new Vector3(1.06, 1.02, 0.9)],
];

export function makeBeast(atmosphere: Atmosphere, textures: BakedTextures, headMesh: Sculpture,
    bodyMesh: Sculpture): Beast {
    const group = new Group(), disposables: { dispose(): void }[] = [];
    const neckGeometry = keep(makeNeckGeometry(72, 260)), spines = keep(makeSpines()), tongue = keep(makeTongue()),
        drool = keep(makeDrool());
    const horn = keep(makeHornMaterial(atmosphere, textures));

    const body = addMesh(group, bodyMesh.levels[0], makeBodyParts(textures, bodyMesh.size,
        makeBeastUniforms(kinds[0][0])));
    body.receiveShadow = true;
    const heads = kinds.map((_, i) => makeHead(i));
    /** The number of heads, damped, and the seconds since one was cut off. */
    let crowd = 1, secondsSinceCut = Infinity;
    return {
        group, heads, move,
        dispose() {
            for (const item of disposables)
                item.dispose();
        },
    };

    function keep<T extends { dispose(): void }>(item: T): T {
        disposables.push(item);
        return item;
    }

    function addMesh(parent: Group, geometry: BufferGeometry, parts: ShaderParts): Mesh {
        const mesh = new Mesh(geometry, keep(makeMaterial(atmosphere, parts)));
        mesh.customDepthMaterial = keep(makeDepthMaterial(atmosphere, parts));
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        parent.add(mesh);
        return mesh;
    }

    function makeHead(index: number): Head {
        const [kind, shape] = kinds[index], uniforms = makeBeastUniforms(kind);
        const objects = new Group(), headGroup = new Group(), neck = new Group();
        objects.add(headGroup, neck);
        group.add(objects);
        headGroup.scale.set(shape.x, shape.y, 1).multiplyScalar(shape.z);
        const frames = Array.from({ length: frameCount * 2 }, () => new Vector4(0, 0, 0, 1));
        const headParts = makeHeadParts(textures, headMesh.size, uniforms);
        const skull = addMesh(headGroup, headMesh.levels[0], headParts);
        addMesh(neck, neckGeometry, makeNeckParts(textures, uniforms, frames));
        addMesh(neck, spines, {
            name: 'spines', uniforms: { uNoise: { value: textures.noise }, uFrames: { value: frames } },
            vertexHead: fastenGlsl, vertex: 'vAt = uv; transformed = fasten(position, objectNormal);',
            fragmentHead: 'uniform sampler2D uNoise; varying vec2 vAt;',
            color: /* glsl */`
                vec4 streaks = texture2D(uNoise, vAt * vec2(2.0, 0.5) + vWorld.y);
                diffuseColor.rgb = mix(vec3(0.028, 0.024, 0.018), vec3(0.16, 0.12, 0.07), vAt.y * 0.8 + streaks.r
                    * 0.4 - 0.2);`,
            roughness: 'roughnessFactor = 0.45;',
            occlusion: 'ao = smoothstep(-0.1, 0.5, vAt.y);',
        });
        const horns = new Mesh(keep(makeHorns(index, index)), horn);
        horns.castShadow = horns.receiveShadow = true;
        headGroup.add(horns);
        const eyeUniforms: EyeUniforms = {
            uEyeColor: { value: new Color(...eyeColors[index % eyeColors.length]) }, uGlow: { value: 1 },
                uPupil: { value: 0.2 },
        };
        const lidMaterial = keep(makeMaterial(atmosphere, {
            name: 'lid', uniforms: { uSkin: { value: textures.skin } },
            vertexHead: 'varying vec3 vLid;', vertex: 'vLid = position;',
            fragmentHead: 'uniform sampler2D uSkin; varying vec3 vLid;',
            color: `vec4 fine = texture2D(uSkin, vLid.xz * 5.0);
                diffuseColor.rgb = vec3(0.055, 0.042, 0.026) * (0.4 + fine.b);`,
            roughness: 'roughnessFactor = 0.42;',
        }));
        const eyes = keep(addEyes(headGroup, keep(makeEyeMaterial(atmosphere, eyeUniforms)), lidMaterial));
        const uTongue = { value: 0 };
        addMesh(headGroup, tongue, getTongueParts({ uTongue, uPhase: { value: index * 1.7 }, uJaw: uniforms.uJaw }));
        const uDrool = { value: 0 };
        const strings = addMesh(headGroup, drool, getDroolParts({ uDrool, uPhase: { value: index * 2.3 },
            uJaw: uniforms.uJaw }));
        strings.castShadow = false;
        return {
            index, drool: uDrool, group: headGroup, neck, objects, uniforms, frames, eyes, eyeUniforms, skull,
                tongue: uTongue, fire: 0,
            isAlive: false, isNew: true, slot: index, root: roots[index], growth: 0, progress: 0, speed: 0,
                raised: new Vector3(), lowered: new Vector3(), jaw: 0.1, lids: 0,
            mouth: new Vector3(), forward: new Vector3(),
        };
    }

    function move(time: number, step: number, input: BeastInput) {
        const count = input.state.heads;
        cutAndGrow(count, step, input.camera);
        crowd += (Math.max(1, count) - crowd) * (1 - Math.exp(-2.5 * step));
        for (const head of heads) {
            moveHead(head, time, step, crowd, input);
            const distance = head.group.position.distanceTo(input.camera.position);
            const level = Math.min(2, input.coarseness + (distance > 4.2 ? 1 : 0)
                + (distance > 9 && input.coarseness ? 1 : 0));
            head.skull.geometry = headMesh.levels[level];
        }
        body.geometry = bodyMesh.levels[input.coarseness ? 1 : 0];
    }

    /** Cuts off random heads, or grows new ones in the free slots, until there are `count`. */
    function cutAndGrow(count: number, step: number, camera: PerspectiveCamera) {
        const alive = heads.filter(head => head.isAlive).sort((a, b) => a.slot - b.slot);
        const isStill = step > 1;
        if (isStill) {
            for (const head of heads)
                head.fall = undefined;
        }
        while (alive.length > count) {
            const at = isStill ? alive.length - 1 : Math.floor(Math.random() * alive.length);
            const [head] = alive.splice(at, 1);
            head.isAlive = false;
            head.fall = isStill ? undefined : startFall(head, camera);
            secondsSinceCut = 0;
        }
        while (alive.length < count) {
            const free = heads.filter(head => !head.isAlive), head = free.find(head => !head.fall) ?? free[0];
            const slot = findFreeSlot(alive);
            Object.assign(head, { isAlive: true, slot, root: roots[slot], growth: 0, fall: undefined, isNew: true });
            alive.push(head);
        }
        // If no head grows back where one is missing, the last one moves there
        secondsSinceCut += step;
        if (secondsSinceCut > 2.5) {
            for (const head of alive) {
                if (head.slot >= count)
                    head.slot = findFreeSlot(alive);
            }
        }
    }
}

const findFreeSlot = (heads: Head[]) => kinds.findIndex((_, slot) => heads.every(head => head.slot !== slot));

const eyeColors: [number, number, number][] = [[1.0, 0.42, 0.04], [0.95, 0.62, 0.08], [0.85, 0.22, 0.03],
    [0.70, 0.75, 0.10]];

const makeBeastUniforms = (kind: Vector4): BeastUniforms => ({
    uJaw: { value: 0.2 },
    uKind: { value: kind },
    uBulbs: { value: Array.from({ length: bulbCount }, () => new Vector4()) },
    uBulbColors: { value: Array.from({ length: bulbCount }, () => new Color()) },
});

/** A grid whose positions hold the turn around the neck and the way along it. */
function makeNeckGeometry(around: number, along: number) {
    const position: number[] = [], index: number[] = [];
    for (let j = 0; j <= along; j++)
        for (let i = 0; i <= around; i++) {
            position.push(i / around, j / along, 0);
            if (i < around && j < along) {
                const k = j * (around + 1) + i;
                index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2);
            }
        }
    return makeGeometry({ position: [position, 3], normal: [position, 3] }, index);
}

// Movement

const [raised, lowered, target, forward, up, right, joint, root, rise, toCamera, back] = Array.from({ length: 11 },
    () => new Vector3());
const controls = Array.from({ length: 6 }, () => new Vector3());
const [pose, other] = [new Quaternion(), new Quaternion()];
const matrix = new Matrix4();

/** Slow, irregular motion around 0. */
const sway = (time: number, seed: number) =>
    Math.sin(time + seed * 7.1) * 0.6 + Math.sin(time * 0.61 + seed * 3.3) * 0.4;
/** A random number between -1 and 1. */
const toss = () => Math.random() * 2 - 1;
const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

function moveHead(head: Head, time: number, step: number, crowd: number, input: BeastInput) {
    const { state, progress, camera, framed, pointer } = input;
    const { index: i, slot, group, isAlive } = head, count = Math.max(1, state.heads);
    const damp = (rate: number) => 1 - Math.exp(-rate * step);
    // New heads break out one after the other
    head.growth += ((isAlive ? 1 : 0) - head.growth) * damp(isAlive ? 1.5 : 2.6);
    head.neck.visible = head.growth > 0.02;
    group.visible = isAlive ? head.neck.visible : head.fall !== undefined;
    head.objects.visible = head.neck.visible || group.visible;
    if (!isAlive && head.growth < 0.02)
        head.growth = 0;

    // Each neck follows the scrolling as a spring of its own, so that they strike one by one
    if (step > 1) {
        head.progress = progress;
        head.speed = 0;
    } else {
        const stiffness = 26 + (i * 5 % 9) * 5, damping = 1.5 * Math.sqrt(stiffness);
        head.speed += ((progress - head.progress) * stiffness - head.speed * damping) * step;
        head.progress += head.speed * step;
    }
    // They lead the camera on the way down
    const p = smooth(0, 0.68, head.progress) + Math.max(0, head.progress - 1) * 0.6;
    const isSleepy = state.mood === 'Sleepy' ? 1 : 0, isHungry = state.mood === 'Hungry' ? 1 : 0;
    const pace = isSleepy ? 0.35 : isHungry ? 1.25 : 0.75, seed = i * 1.37 + 0.4;
    const strike = isHungry * Math.max(0, Math.sin(time * 0.55 + seed * 5)) ** 24;

    const slotRate = head.isNew ? 1 : damp(1.6), aspect = framed.aspect;
    head.isNew = false;
    head.raised.lerp(raised.set(...getRaisedSlot(slot, aspect)), slotRate);
    head.lowered.lerp(lowered.set(...getLoweredSlot(slot, count, aspect)), slotRate);

    // On the first page a head stands in the scene; on the second it hangs before the camera
    const breath = Math.sin(time * (0.9 - 0.4 * isSleepy) + seed) * 0.05;
    const wide = Math.min(framed.tanX * 11.5, 3.6), high = 3.3;
    raised.set(head.raised.x * wide, 7.0 + head.raised.y * high - Math.max(0, 3 - crowd) * 0.35 - isSleepy
        * (0.9 + 0.4 * sway(1, seed)), head.raised.z)
        .add(right.set(sway(time * pace * 0.8, seed) * 0.22, sway(time * pace * 0.7, seed + 2) * 0.16 + breath,
            sway(time * pace * 0.5, seed + 4) * 0.25 + strike * 1.6));
    // Heads that should look small stay in front of the body, and are smaller
    const wantedDepth = 0.95 / (2 * head.lowered.z * Math.min(framed.tanX, framed.tanY * 0.85)),
        depth = Math.min(wantedDepth, 6.0);
    const shrinking = 1 + (Math.max(0.6, depth / wantedDepth) - 1) * p;
    unproject(camera, framed, head.lowered.x * 0.9 - 0.03 + sway(time * pace * 0.8, seed) * 0.035,
        head.lowered.y + sway(time * pace * 0.7, seed + 2) * 0.03 - isSleepy * 0.12, depth * (1 - strike * 0.16),
            lowered);
    // Between the pages the heads rear up a little before they come down
    target.lerpVectors(raised, lowered, p);
    target.y += Math.sin(Math.min(1, Math.max(0, p)) * Math.PI) * 0.3;

    root.set(...head.root);
    rise.set(...getRise(head.root)).normalize();
    target.lerpVectors(root, target, smooth(0, 1, head.growth) * 0.98 + 0.02);

    // Where it looks: at the reader, at the pointer, or around
    toCamera.subVectors(camera.position, target).normalize();
    const wander = (1 - p) * (1 - isSleepy * 0.6);
    let yaw = (head.raised.x * 0.5 + sway(time * pace * 0.45, seed + 9) * 0.42) * wander + sway(time * 0.6, seed + 5)
        * 0.07 * p;
    let pitch = (0.04 + sway(time * pace * 0.5, seed + 3) * 0.12) * wander + isSleepy * (0.35 - 0.1 * p);
    if (pointer) {
        joint.copy(target).project(camera);
        const attention = (0.75 - 0.55 * p) * (1 - 0.8 * isSleepy);
        yaw = yaw * 0.45 + (pointer.x - joint.x) * 0.55 * attention;
        pitch = pitch * 0.6 - (pointer.y - joint.y) * 0.4 * attention;
    }
    // The snout points a little below the lens, so that the eyes look over it
    pitch += 0.20 * p + 0.16 * (1 - p) - strike * 0.15;
    head.fire += ((state.fire && isAlive && isFireHead(slot, count) ? 1 : 0) - head.fire) * damp(3);
    yaw *= 1 - head.fire * 0.8;
    pitch *= 1 - head.fire * 0.8;
    // Fire goes up into the sky, or down onto the rock, but not toward the page's content
    forward.set(-0.42, 0.62 - 1.15 * p, 0.62).normalize();
    forward.lerpVectors(toCamera, forward, head.fire * 0.95).normalize();
    right.set(forward.z, 0, -forward.x).normalize();
    up.crossVectors(forward, right);
    matrix.makeBasis(right, up, forward);
    pose.setFromRotationMatrix(matrix);
    pose.multiply(other.setFromAxisAngle(right.set(0, 1, 0), yaw))
        .multiply(other.setFromAxisAngle(right.set(1, 0, 0), pitch))
        .multiply(other.setFromAxisAngle(right.set(0, 0, 1),
            sway(time * pace * 0.4, seed + 6) * 0.10 - head.lowered.x * 0.16 * p - head.raised.x * 0.12 * (1 - p)));
    group.quaternion.copy(pose);
    const alone = 1 + Math.max(0, 4 - crowd) * 0.11 * (1 - p);
    const size = 1.12 * kinds[i][1].z * shrinking * alone * (0.15 + 0.85 * smooth(0, 0.9, head.growth));
    group.scale.set(kinds[i][1].x * size, kinds[i][1].y * size, size);
    // `target` is the middle of the head
    forward.set(0, 0, 1).applyQuaternion(pose);
    up.set(0, 1, 0).applyQuaternion(pose);
    group.position.copy(target).addScaledVector(forward, -0.4 * size);
    joint.set(...neckJoint).multiply(group.scale).applyQuaternion(pose).add(group.position);
    group.updateMatrixWorld();

    // The neck rises from the shoulders and arrives at the back of the head
    const reach = joint.distanceTo(root), lean = head.raised.x;
    controls[0].copy(root);
    controls[1].copy(root).addScaledVector(rise, reach * 0.42);
    // On the first page each neck is an S, seen from the front and from the side
    const bend = (Math.sign(lean || 1) * 0.9 + Math.sin(i * 2.1) * 0.8) * (1 - p) * Math.min(1, reach / 4);
    controls[2].set(root.x + lean * (2.4 - p * 1.6) + bend, root.y + reach * (0.70 + 0.05 * p),
        root.z - 1.3 * (1 - p) + reach * 0.55 * p);
    controls[3].copy(joint).addScaledVector(forward, -reach * (0.52 - 0.12 * p)).add(right.set(
        -lean * 0.5 * (1 - p) - bend * 0.9, reach * (0.22 + 0.22 * p), 0));
    controls[4].copy(joint).addScaledVector(forward, -reach * 0.20).addScaledVector(up, reach * 0.03);
    controls[5].copy(joint).addScaledVector(forward, 0.06);
    right.set(sway(time * pace * 0.6, seed + 11) * 0.12, 0, sway(time * pace * 0.5, seed + 12) * 0.12);
    for (let j = 1; j < 4; j++)
        controls[j].add(right);
    const swelling = 1 + breath * 0.5, base = 0.47;
    // The end of a stump is round
    const getEnd = (s: number) => isAlive ? 1 : Math.sqrt(1 - Math.max(0, (s - 0.9) / 0.1) ** 2);
    sampleNeck(controls, back.set(lean * 0.5, 0.2, -1).normalize(), up, s =>
        getEnd(s) * size * (neckRadius + (base - neckRadius) * (1 - s) ** 1.6 * swelling + 0.05 * smooth(0.12, 0,
            Math.abs(s - 0.86))),
        head.frames);

    // The face
    if (head.fall)
        fall(head, head.fall, step);
    const snapping = isHungry * (0.42 + 0.16 * Math.sin(time * 2.1 + seed * 4) + strike * 0.35);
    const jaw = Math.max(isSleepy * 0.05 + (1 - isSleepy) * (0.10 + 0.05 * Math.sin(time * 0.9 + seed) + 0.24 * p),
        snapping,
        head.fire * 0.72);
    head.jaw += (jaw - head.jaw) * damp(7);
    head.uniforms.uJaw.value = head.jaw;
    const blink = Math.max(0, 1 - Math.abs((time * 0.21 + seed * 0.77) % 1 - 0.5) * 42);
    head.lids += (Math.max(isAlive ? 0 : 0.8, isSleepy * (0.68 + 0.1 * Math.sin(time * 0.4 + seed)), blink) - head.lids)
        * damp(blink ? 30 : 9);
    closeLids(head.eyes, head.lids);
    head.eyeUniforms.uPupil.value = 0.22 + 0.10 * Math.sin(time * 0.37 + seed) + isHungry * 0.15;
    head.eyeUniforms.uGlow.value = (state.isDark ? 1.5 : 0.45) * (1 - 0.5 * isSleepy);
    const flick = Math.max(0, Math.sin(time * 0.8 + seed * 6)) ** 5;
    head.tongue.value = (0.12 + flick * 0.85 + isHungry * 0.3) * (1 - head.fire) * (1 - 0.7 * isSleepy);
    head.drool.value += (isHungry * (1 - head.fire) + 0.25 * p * (1 - isSleepy) - head.drool.value) * damp(2);
    head.mouth.set(0, -0.12, 0.75).applyMatrix4(group.matrixWorld);
    head.forward.copy(forward);
}

/** Lets go of a head, which was where the last frame showed it. */
function startFall({ group }: Head, camera: PerspectiveCamera): Fall {
    return {
        age: 0, pace: group.position.distanceTo(camera.position) / 10,
        velocity: new Vector3(toss() * 0.9, 1.6, 0.8), axis: new Vector3(1, toss() * 0.5, toss()).normalize(),
        spin: 2.2 + Math.random() * 1.6, scale: group.scale.clone(), position: group.position.clone(),
        pose: group.quaternion.clone(),
    };
}

/** Moves a head that was cut off, until it is out of view. */
function fall(head: Head, fall: Fall, step: number) {
    const { group } = head;
    fall.age += step;
    fall.velocity.y -= 14 * step;
    fall.position.addScaledVector(fall.velocity, step * fall.pace);
    fall.pose.premultiply(other.setFromAxisAngle(fall.axis, fall.spin * step));
    group.position.copy(fall.position);
    group.quaternion.copy(fall.pose);
    group.scale.copy(fall.scale);
    group.updateMatrixWorld();
    if (fall.age > 1.8)
        head.fall = undefined;
}

/** The slots whose heads breathe fire: those away from the page's content, and never the one in
 *  front. */
const isFireHead = (slot: number, count: number) => count === 1 || slot === 1 || slot === 6;
