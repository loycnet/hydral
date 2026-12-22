// The small parts of a beast that need no sculpting: horns, eyes, eyelids, tongue, spines.
import {
    BufferAttribute, BufferGeometry, type Color, type IUniform, Group, type Material, Mesh, type Object3D,
    SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { eye, eyeRadius, gaze } from './anatomy';
import type { BakedTextures } from './bakeTextures';
import { type Atmosphere, makeMaterial, type ShaderParts, type Uniforms } from './materials';
import { neckGlsl } from './skins';

/** A point of a tapering tube: its center and radius. */
export type TubePoint = [x: number, y: number, z: number, radius: number];

/** Makes a tube through `points`; its uv goes around it and along it. `getWobble` changes the
 *  radius. */
export function makeTube(points: TubePoint[], around: number, along: number,
    getWobble: (turn: number, s: number) => number = () => 1): BufferGeometry {
    const centers = points.map(p => new Vector3(p[0], p[1], p[2]));
    const position: number[] = [], uv: number[] = [], index: number[] = [];
    const at = new Vector3(), next = new Vector3(), tangent = new Vector3(), up = new Vector3(0, 1, 0.01),
        side = new Vector3();
    for (let j = 0; j <= along; j++) {
        const s = j / along;
        const radius = readSpline(centers, points, s, at);
        readSpline(centers, points, Math.min(1, s + 0.01), next);
        if (s < 1)
            tangent.subVectors(next, at).normalize();
        side.crossVectors(up, tangent).normalize();
        up.crossVectors(tangent, side).normalize();
        for (let i = 0; i <= around; i++) {
            const turn = i / around, a = turn * Math.PI * 2, r = radius * getWobble(turn % 1, s);
            const x = Math.cos(a) * r, y = Math.sin(a) * r;
            position.push(at.x + side.x * x + up.x * y, at.y + side.y * x + up.y * y, at.z + side.z * x + up.z * y);
            uv.push(turn, s);
            if (i < around && j < along) {
                const k = j * (around + 1) + i;
                index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
            }
        }
    }
    return makeGeometry({ position: [position, 3], uv: [uv, 2] }, index);
}

export function makeGeometry(attributes: Record<string, [data: number[], width: number]>,
    index: number[]): BufferGeometry {
    const geometry = new BufferGeometry();
    for (const [name, [data, width]] of Object.entries(attributes))
        geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), width));
    geometry.setIndex(index);
    if (!attributes.normal)
        geometry.computeVertexNormals();
    return geometry;
}

function readSpline(centers: Vector3[], points: TubePoint[], s: number, out: Vector3): number {
    const at = s * (points.length - 1), i = Math.min(Math.floor(at), points.length - 2), f = at - i;
    const pick = (j: number) => Math.min(Math.max(j, 0), points.length - 1);
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(j => centers[pick(j)]);
    const blend = (p: number, q: number, r: number, t: number) =>
        q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - t + f * (3 * (q - r) + t - p)));
    out.set(blend(a.x, b.x, c.x, d.x), blend(a.y, b.y, c.y, d.y), blend(a.z, b.z, c.z, d.z));
    return points[i][3] + (points[i + 1][3] - points[i][3]) * f;
}

const mirror = (points: TubePoint[]) => points.map(([x, y, z, r]): TubePoint => [-x, y, z, r]);

// Horns grow from the brow and the back of the skull; each kind has them for the left side.
const hornKinds: TubePoint[][][] = [
    // A bull's: out, up and forward
    [[[0.20, 0.33, 0.02, 0.10], [0.34, 0.50, -0.10, 0.105], [0.54, 0.64, -0.22, 0.085], [0.72, 0.76, -0.20, 0.06],
        [0.80, 0.92, -0.08, 0.032], [0.79, 1.04, 0.04, 0.004]]],
    // Swept back, above a smaller pair
    [[[0.19, 0.33, 0.04, 0.085], [0.27, 0.55, -0.18, 0.09], [0.35, 0.80, -0.42, 0.066], [0.36, 1.06, -0.60, 0.036],
        [0.32, 1.24, -0.68, 0.004]],
    [[0.33, 0.26, -0.08, 0.055], [0.52, 0.36, -0.26, 0.05], [0.70, 0.52, -0.40, 0.03], [0.78, 0.70, -0.46, 0.004]]],
    // A crown of spikes
    [[[0.13, 0.36, 0.10, 0.06], [0.17, 0.56, 0.0, 0.05], [0.20, 0.80, -0.12, 0.004]],
        [[0.25, 0.34, -0.02, 0.066], [0.37, 0.56, -0.16, 0.055], [0.46, 0.86, -0.30, 0.004]],
        [[0.33, 0.26, -0.12, 0.058], [0.53, 0.40, -0.28, 0.046], [0.70, 0.62, -0.42, 0.004]]],
];

/** Makes the horns of kind `kind`; those of an odd `seed` have lost a tip in a fight. */
export function makeHorns(kind: number, seed: number): BufferGeometry {
    const tubes = hornKinds[kind % hornKinds.length].flatMap((points, i) => [points, mirror(points)].map((side, j) => {
        const isBroken = seed % 2 === 1 && i === 0 && j === (seed >> 1) % 2;
        const kept: TubePoint[] = isBroken ? side.slice(0, Math.ceil(side.length * 0.6)) : side;
        const tube = makeTube(kept, 18, 72, (turn, s) => {
            const rings = Math.sin(s * 95 + Math.sin(turn * 6.28 + seed) * 1.2) * 0.5 + 0.5;
            const rough = Math.sin(turn * 25 + seed) * 0.03 + Math.sin(turn * 44 + s * 9) * 0.015;
            return (1 + rough + (rings ** 3 - 0.4) * 0.10 * (1 - s * 0.8)) * (isBroken && s === 1 ? 0.2 : 1);
        });
        return tube;
    }));
    return mergeGeometries(tubes);
}

export function makeHornMaterial(atmosphere: Atmosphere, textures: BakedTextures): Material {
    return makeMaterial(atmosphere, {
        name: 'horn',
        uniforms: { uNoise: { value: textures.noise } },
        vertexHead: 'varying vec2 vAt;',
        vertex: 'vAt = uv;',
        fragmentHead: 'uniform sampler2D uNoise; varying vec2 vAt;',
        color: /* glsl */`
            vec4 streaks = texture2D(uNoise, vAt * vec2(3.0, 0.35)), chips = texture2D(uNoise, vAt * vec2(2.0, 3.0));
            diffuseColor.rgb = mix(vec3(0.020, 0.017, 0.014), vec3(0.15, 0.115, 0.07),
                smoothstep(0.30, 0.95, streaks.r * 0.5 + vAt.y * 0.55 + chips.g * 0.2 - 0.05));
            diffuseColor.rgb *= 0.55 + 0.6 * chips.a;`,
        roughness: 'roughnessFactor = 0.46 + 0.35 * chips.r;',
        normal: /* glsl */`
            vec4 grain = texture2D(uNoise, vAt * vec2(6.0, 1.3) + 0.7);
            normal = normalize(normal + vec3(streaks.r - chips.a, streaks.g - grain.r, 0.0) * 0.55);
            float up = inverseTransformDirection(normal, viewMatrix).y;
            float snow = uSnow * smoothstep(0.72, 0.92, up + (chips.r - 0.5) * 1.1);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.67, 0.74), snow);
            roughnessFactor = mix(roughnessFactor, 0.8, snow);`,
        occlusion: 'ao = smoothstep(-0.05, 0.16, vAt.y);',
    });
}

export interface EyeUniforms extends Uniforms {
    uEyeColor: IUniform<Color>;
    /** How bright the eyes glow. */
    uGlow: IUniform<number>;
    /** The pupil's width, from 0 to 1. */
    uPupil: IUniform<number>;
}

export interface Eyes {
    lids: Object3D[];
    dispose(): void;
}

/** Adds eyeballs and the lids that close over them to a head. */
export function addEyes(head: Object3D, eyeMaterial: Material, lidMaterial: Material): Eyes {
    const ball = new SphereGeometry(eyeRadius, 28, 20), lid = new SphereGeometry(eyeRadius * 1.075, 24, 12, 0, Math.PI
        * 2, 0, 1.45);
    const eyes: Eyes = {
        lids: [],
        dispose() {
            ball.dispose();
            lid.dispose();
        },
    };
    for (const side of [1, -1]) {
        const socket = new Group();
        socket.position.set(eye[0] * side, eye[1], eye[2]);
        socket.lookAt(new Vector3((eye[0] + gaze[0]) * side, eye[1] + gaze[1], eye[2] + gaze[2]).add(head.position));
        socket.rotateZ(0.40 * side);
        head.add(socket);
        const eyeball = new Mesh(ball, eyeMaterial);
        socket.add(eyeball);
        for (const isUpper of [true, false]) {
            const cover = new Mesh(lid, lidMaterial);
            cover.userData.isUpper = isUpper;
            socket.add(cover);
            eyes.lids.push(cover);
        }
    }
    return eyes;
}

/** Closes the lids: 0 is open and 1 is shut. */
export function closeLids(eyes: Eyes, amount: number) {
    for (const lid of eyes.lids)
        lid.rotation.x = lid.userData.isUpper ? -0.75 + amount * 0.93 : Math.PI + 0.75 - amount * 0.63;
}

export function makeEyeMaterial(atmosphere: Atmosphere, uniforms: EyeUniforms): Material {
    return makeMaterial(atmosphere, {
        name: 'eye',
        uniforms,
        vertexHead: 'varying vec3 vBall;',
        vertex: 'vBall = normalize(position);',
        fragmentHead: 'varying vec3 vBall; uniform vec3 uEyeColor; uniform float uGlow, uPupil;',
        color: /* glsl */`
            float r = length(vBall.xy), turn = atan(vBall.y, vBall.x);
            float slit = abs(vBall.x) - (0.03 + 0.30 * uPupil) * sqrt(max(0.0, 1.0 - pow(vBall.y / 0.66, 2.0)));
            float pupil = 1.0 - smoothstep(-0.02, 0.025, slit);
            float fibers = 0.55 + 0.45 * sin(turn * 37.0 + sin(turn * 11.0) * 3.0 + r * 16.0)
                * sin(turn * 23.0 - r * 9.0);
            vec3 iris = uEyeColor * mix(1.25, 0.30, smoothstep(0.05, 0.62, r)) * (0.6 + 0.6 * fibers);
            iris = mix(iris, uEyeColor.bgr * vec3(0.6, 0.5, 0.2) + uEyeColor * 0.6,
                0.35 * smoothstep(0.12, 0.0, slit));
            float white = smoothstep(0.60, 0.72, r);
            iris = mix(iris, vec3(0.10, 0.035, 0.02), white);
            iris *= 1.0 - pupil;
            diffuseColor.rgb = iris * 0.7;`,
        roughness: 'roughnessFactor = 0.07;',
        emissive: 'totalEmissiveRadiance = iris * uGlow * (1.0 - white * 0.8);',
    });
}

/** Makes the forked tongue, whose vertices its material's shader bends. */
export function makeTongue(): BufferGeometry {
    const position: number[] = [], index: number[] = [], around = 8, along = 26;
    for (const side of [-1, 1])
        for (let j = 0; j <= along; j++)
            for (let i = 0; i <= around; i++) {
                if (i < around && j < along) {
                    const k = position.length / 3;
                    index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
                }
                position.push(i / around, j / along, side);
            }
    return makeGeometry({ position: [position, 3], normal: [position, 3] }, index);
}

export const getTongueParts = (uniforms: Uniforms): ShaderParts => ({
    name: 'tongue',
    uniforms,
    vertexHead: /* glsl */`
        uniform float uJaw, uTongue; // how far it is out
        uniform float uPhase;
        varying float vAlongTongue;
        vec3 getTongue(float s, float side) {
            float wave = sin(s * 5.0 - uTime * 7.0 + uPhase) * uTongue * s * s;
            float fork = max(s - 0.80, 0.0);
            vec3 at = vec3(side * (0.016 + fork * fork * 2.4 + fork * 0.15) + sin(uTime * 2.3 + uPhase) * 0.05 * s * s
                * uTongue,
                -0.15 + 0.05 * sin(s * 3.0) + wave * 0.11 - uTongue * s * s * 0.20,
                0.25 + s * (0.60 + 0.60 * uTongue));
            // It lies on the jaw
            float angle = uJaw * mix(0.85, 0.45, s * uTongue), c = cos(angle), t = sin(angle);
            at.yz = vec2(at.y * c - at.z * t, at.z * c + at.y * t);
            return at;
        }`,
    vertex: /* glsl */`
        float s = position.y, a = position.x * 6.2831853;
        vec3 at = getTongue(s, position.z), ahead = normalize(getTongue(s + 0.02, position.z) - at);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), ahead)), over = cross(ahead, side);
        float width = mix(0.105, 0.040, smoothstep(0.1, 0.85, s)) * (1.0 - smoothstep(0.80, 1.0, s) * 0.92);
        objectNormal = side * cos(a) + over * sin(a);
        transformed = at + (side * cos(a) + over * sin(a) * 0.55) * width;
        vAlongTongue = s;`,
    fragmentHead: 'varying float vAlongTongue;',
    color: `diffuseColor.rgb = mix(vec3(0.17, 0.035, 0.035),
                vec3(0.035, 0.014, 0.02), smoothstep(0.45, 0.95, vAlongTongue));`,
    roughness: 'roughnessFactor = 0.5;',
    occlusion: 'ao = smoothstep(0.0, 0.8, vAlongTongue) * 0.5;',
});

/** Makes strings of drool that hang from the lower lip, which their shader lets down. */
export function makeDrool(): BufferGeometry {
    const position: number[] = [], index: number[] = [], around = 5, along = 18;
    for (let strand = 0; strand < 6; strand++)
        for (let j = 0; j <= along; j++)
            for (let i = 0; i <= around; i++) {
                if (i < around && j < along) {
                    const k = position.length / 3;
                    index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
                }
                position.push(i / around, j / along, strand);
            }
    return makeGeometry({ position: [position, 3], normal: [position, 3] }, index);
}

export const getDroolParts = (uniforms: Uniforms): ShaderParts => ({
    name: 'drool',
    uniforms,
    vertexHead: 'uniform float uJaw, uDrool, uPhase;',
    vertex: /* glsl */`
        float strand = position.z, s = position.y, a = position.x * 6.2831853, side = mod(strand, 2.0) * 2.0 - 1.0;
        float random = fract(sin(strand * 12.7 + uPhase) * 437.5), z = 1.06 - 0.22 * floor(strand * 0.5) - 0.12
            * random;
        float c = cos(uJaw), t = sin(uJaw), y = -0.10;
        vec3 from = vec3(side * mix(0.09, 0.225, smoothstep(1.05, 0.6, z)), y * c - z * t, z * c + y * t);
        // Each string stretches, thins, and lets go of its drop
        float age = fract(uTime * (0.10 + 0.08 * random) + random), reach = (0.06 + 0.62 * age * age) * uDrool;
        float bead = exp(-pow((s - 0.94) * 13.0, 2.0)) * 0.013, width = 0.0055 * (1.0 - 0.7 * age * s) + bead;
        vec3 fall = normalize(transpose(mat3(modelMatrix)) * vec3(0.02 * sin(uTime * 1.7 + strand), -1.0, 0.0));
        vec3 side3 = normalize(cross(fall, vec3(0.1, 0.2, 1.0))), over = cross(side3, fall);
        objectNormal = side3 * cos(a) + over * sin(a);
        transformed = from + fall * reach * s + objectNormal * width * step(0.01, uDrool)
            * (1.0 - smoothstep(0.985, 1.0, s));`,
    color: 'diffuseColor.rgb = vec3(0.20, 0.19, 0.15);',
    roughness: 'roughnessFactor = 0.04;',
});

/** Vertex code for things fastened to a neck. The attribute `at` is their place on the neck (from
 *  0
 *  to 1) and around it (turns from its back), and the position is relative to the skin there. */
export const fastenGlsl = /* glsl */`
${neckGlsl}
attribute vec2 at;
varying vec2 vAt;
vec3 fasten(vec3 local, inout vec3 n) {
    vec4 rotation, middle = getSpine(at.x, rotation);
    float turn = at.y * 6.2831853, c = cos(turn), s = sin(turn);
    mat3 around = mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
    n = rotate(rotation, around * n);
    return middle.xyz + rotate(rotation, around * (vec3(0.0, middle.w * 0.97, 0.0) + local * middle.w / 0.36));
}`;

/** Makes the row of spines on a neck's back. */
export function makeSpines(): BufferGeometry {
    const blades: BufferGeometry[] = [], count = 30;
    for (let i = 0; i < count; i++) {
        const s = 0.05 + 0.91 * i / count, isLarge = i % 3 === 0, random = Math.abs(Math.sin(i * 12.9) * 43758.5) % 1;
        const length = (isLarge ? 0.23 : 0.13) * (0.75 + random * 0.5), lean = (random - 0.5) * 0.06;
        const blade = makeTube([[0, -0.05, 0.02, 0.055], [lean * 0.3, length * 0.45, -length * 0.18, 0.040],
            [lean, length, -length * 0.75, 0.003]], 7, 7, turn => 1 - 0.45 * Math.abs(Math.cos(turn * Math.PI * 2)));
        const n = blade.getAttribute('position').count;
        blade.setAttribute('at',
            new BufferAttribute(new Float32Array(n * 2).map((_, k) => k % 2 ? lean * 0.6 : s), 2));
        blades.push(blade);
    }
    return mergeGeometries(blades);
}
