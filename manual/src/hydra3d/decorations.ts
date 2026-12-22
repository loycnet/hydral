// What the hydra wears at Christmas: Santa hats, strings of light bulbs, and a scarf.
import {
    type BufferGeometry, BufferAttribute, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, LatheGeometry,
    Matrix4,
    type Material, Mesh, Quaternion, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { BakedTextures } from './bakeTextures';
import type { Head } from './beast';
import { type Atmosphere, makeDepthMaterial, makeMaterial, type ShaderParts } from './materials';
import { readFrame } from './neckCurve';
import { fastenGlsl, makeGeometry, makeTube, type TubePoint } from './parts';
import { bulbCount } from './skins';

export interface Decorations {
    /** Shows or hides them, and lights the bulbs. */
    move(time: number, isShown: boolean, brightness: number): void;
    dispose(): void;
}

/** Where bulb `i` hangs: along the neck, and turns around it from its back. The first is at the
 *  head. */
const getBulbPlace = (i: number) => ({ s: 0.93 - 0.80 * i / (bulbCount - 1), turn: 0.36 + i * 0.29 });
const bulbPlaces = Array.from({ length: bulbCount }, (_, i) => getBulbPlace(i));
const bulbColors = ['#ff2a12', '#ffb01e', '#1fd04a', '#2a6bff', '#ff5a1a'].map(color => new Color(color));

export function decorate(heads: Head[], group: Group, atmosphere: Atmosphere, textures: BakedTextures): Decorations {
    const disposables: (Material | BufferGeometry)[] = [];
    const wire = keep(makeWire()), clothes: Group[] = [], noise = { uNoise: { value: textures.noise } };
    const cloth = keep(makeMaterial(atmosphere, getClothParts(noise), { side: DoubleSide }));
    const fur = keep(makeMaterial(atmosphere, getFurParts(noise), { alphaToCoverage: true }));

    const bulbs = new InstancedMesh(keep(makeBulb()), keep(makeMaterial(atmosphere, {
        name: 'bulb', uniforms: {},
        vertexHead: 'varying float vUp;', vertex: 'vUp = position.y;', fragmentHead: 'varying float vUp;',
        color: /* glsl */`
            float isGlass = smoothstep(0.004, 0.0, vUp);
            vec3 lit = vColor;
            diffuseColor.rgb = mix(vec3(0.02, 0.035, 0.022), min(lit * 0.25, vec3(0.3)), isGlass);`,
        roughness: 'roughnessFactor = mix(0.5, 0.08, isGlass);',
        emissive: /* glsl */`
            float facing = abs(dot(normal, normalize(vViewPosition)));
            totalEmissiveRadiance = (lit * mix(0.35, 1.7, facing * facing) + vec3(0.9, 0.75, 0.5) * dot(lit,
                vec3(0.3)) * pow(facing, 7.0)) * isGlass;`,
    })), heads.length * bulbCount);
    bulbs.instanceMatrix.setUsage(DynamicDrawUsage);
    bulbs.frustumCulled = false;
    bulbs.setColorAt(0, bulbColors[0]);
    group.add(bulbs);

    for (const head of heads) {
        const onHead = new Group(), onNeck = new Group(), hat = makeHat(head.index);
        const hatMesh = new Mesh(keep(hat.cloth), cloth), furMesh = new Mesh(keep(hat.fur), fur);
        hatMesh.castShadow = hatMesh.receiveShadow = furMesh.receiveShadow = true;
        onHead.add(hatMesh, furMesh);
        head.group.add(onHead);
        const frames = { uFrames: { value: head.frames } };
        const wireParts: ShaderParts = {
            name: 'wire', uniforms: frames, vertexHead: fastenGlsl,
                vertex: 'transformed = fasten(position, objectNormal);',
            color: 'diffuseColor.rgb = vec3(0.008, 0.018, 0.010);', roughness: 'roughnessFactor = 0.45;',
        };
        onNeck.add(new Mesh(wire, keep(makeMaterial(atmosphere, wireParts))));
        if (head.index === 0 || head.index === 4) {
            const parts = getScarfParts({ ...noise, ...frames, uWind: { value: head.index } });
            const scarf = new Mesh(keep(makeScarf(head.index)),
                keep(makeMaterial(atmosphere, parts, { side: DoubleSide, alphaTest: 0.5 })));
            scarf.customDepthMaterial = keep(makeDepthMaterial(atmosphere, parts));
            scarf.castShadow = scarf.receiveShadow = true;
            onNeck.add(scarf);
        }
        for (const mesh of onNeck.children)
            mesh.frustumCulled = false;
        head.neck.add(onNeck);
        clothes.push(onHead, onNeck);
    }
    return {
        move,
        dispose() {
            for (const item of disposables)
                item.dispose();
            bulbs.dispose();
        },
    };

    function keep<T extends Material | BufferGeometry>(item: T): T {
        disposables.push(item);
        return item;
    }

    function move(time: number, isShown: boolean, brightness: number) {
        bulbs.visible = isShown;
        for (const item of clothes)
            item.visible = isShown;
        for (const { index, frames, uniforms, growth } of heads)
            for (let i = 0; i < bulbCount; i++) {
                const { s, turn } = bulbPlaces[i], at = index * bulbCount + i;
                const radius = readFrame(frames, s, position, rotation), size = radius / 0.36 * 1.05, a = turn
                    * Math.PI * 2;
                out.set(Math.sin(a), Math.cos(a), 0).applyQuaternion(rotation);
                position.addScaledVector(out, radius * 0.99 + 0.045 * size);
                // It leans on the skin and points down
                hang.copy(out).multiplyScalar(0.55).add(down).normalize();
                matrix.compose(position, rotation.setFromUnitVectors(down, hang),
                    scale.setScalar(growth > 0.02 ? size : 0));
                bulbs.setMatrixAt(at, matrix);
                // Old bulbs: they twinkle one by one, some are weak, and a few are broken
                const random = Math.abs(Math.sin(at * 78.233) * 43758.5453) % 1;
                const twinkle = 0.55 + 0.45 * Math.sin(time * (1.1 + random * 1.7) + random * 40);
                const light = random < 0.06 ? 0 : brightness * (0.35 + 0.65 * twinkle)
                    * (0.7 + 0.6 * ((random * 17) % 1));
                color.copy(bulbColors[(i + index * 2) % bulbColors.length]);
                position.addScaledVector(hang, 0.07 * size);
                uniforms.uBulbs.value[i].set(position.x, position.y, position.z,
                    isShown && growth > 0.3 ? light * 0.20 : 0);
                uniforms.uBulbColors.value[i].copy(color);
                bulbs.setColorAt(at, color.multiplyScalar(0.12 + light * 1.5));
            }
        bulbs.instanceMatrix.needsUpdate = true;
        if (bulbs.instanceColor)
            bulbs.instanceColor.needsUpdate = true;
    }
}

const [position, out, hang, scale] = Array.from({ length: 4 }, () => new Vector3());
const down = new Vector3(0, -1, 0), rotation = new Quaternion(), matrix = new Matrix4(), color = new Color();

/** An old-fashioned pointed bulb that hangs from its socket at the origin. */
function makeBulb() {
    const outline = [[0, 0.03], [0.021, 0.03], [0.024, 0.0], [0.026, -0.004], [0.036, -0.022], [0.042, -0.045],
        [0.040, -0.07],
        [0.030, -0.10], [0.016, -0.126], [0.004, -0.142], [0, -0.144]];
    return new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), 14);
}


function makeWire(): BufferGeometry {
    const along = 220, around = 5, positions: number[] = [], places: number[] = [], index: number[] = [];
    const last = getBulbPlace(bulbCount - 1), first = getBulbPlace(0);
    for (let j = 0; j <= along; j++) {
        const t = j / along;
        for (let i = 0; i <= around; i++) {
            const a = i / around * Math.PI * 2;
            // It sags a little between the bulbs
            const slack = Math.sin(t * (bulbCount - 1) * Math.PI) ** 2;
            positions.push(0, 0.030 - 0.012 * slack + Math.sin(a) * 0.009, Math.cos(a) * 0.009 - slack * 0.05);
            places.push(first.s + (last.s - first.s) * t, first.turn + (last.turn - first.turn) * t);
            if (i < around && j < along) {
                const k = j * (around + 1) + i;
                index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
            }
        }
    }
    return makeGeometry({ position: [positions, 3], normal: [positions, 3], at: [places, 2] }, index);
}

/** A hat of heavy cloth that has slumped to a side, and its fur: many thin shells whose shader
 *  draws hairs. */
function makeHat(seed: number): { cloth: BufferGeometry; fur: BufferGeometry } {
    const side = seed % 2 ? -1 : 1, slump = 0.8 + 0.4 * Math.abs(Math.sin(seed * 5.1));
    const lean = (x: number, y: number, z: number, r: number): TubePoint => [x * side * slump + 0.015 * side, 0.425
        + y, z - 0.055, r];
    const spine = [lean(0, -0.03, 0.0, 0.265), lean(0.01, 0.09, -0.015, 0.250), lean(0.05, 0.24, -0.05, 0.200),
        lean(0.15, 0.37, -0.11, 0.150), lean(0.29, 0.41, -0.17, 0.112), lean(0.41, 0.32, -0.20, 0.080),
        lean(0.46, 0.18, -0.19, 0.055), lean(0.465, 0.09, -0.18, 0.035)];
    const cloth = makeTube(spine, 56, 54, (turn, s) => {
        const a = turn * Math.PI * 2, loose = Math.min(1, s * 3) * (1 - s * 0.4);
        // Folds across the bends, and long creases
        return 1 + loose * (0.12 * Math.sin(s * 46 + Math.sin(a + seed) * 2.6 + seed)
            * (0.5 + 0.5 * Math.cos(a * 2 + s * 5 + seed))
            + 0.08 * Math.sin(a * 3 + s * 7 + seed * 2) + 0.03 * Math.sin(a * 7 - s * 15));
    });
    const brim: BufferGeometry[] = [], shells = 12;
    const [bx, by, bz] = spine[0], tip = spine[spine.length - 1];
    for (let shell = 0; shell < shells; shell++) {
        const out = shell / (shells - 1), ring: number[] = [], uv: number[] = [], normal: number[] = [],
            index: number[] = [];
        const around = 48, across = 10;
        for (let j = 0; j <= around; j++)
            for (let i = 0; i <= across; i++) {
                const a = j / around * Math.PI * 2, b = i / across * Math.PI * 2;
                const lump = 1 + 0.10 * Math.sin(a * 5 + seed) + 0.07 * Math.sin(a * 11 + b + seed * 3);
                const r = (0.050 + out * 0.046) * lump, nx = Math.cos(a) * Math.cos(b), nz = Math.sin(a)
                    * Math.cos(b), ny = Math.sin(b);
                // The hairs hang, so the outer shells sink
                ring.push(bx + Math.cos(a) * 0.262 + nx * r, by + 0.012 + ny * r * 1.15 - out * out * 0.014 - 0.03
                    * Math.cos(a) * side
                    + 0.012 * Math.sin(a * 3 + seed), bz + Math.sin(a) * 0.275 + nz * r);
                normal.push(nx, ny, nz);
                uv.push(j / around * 22 + b * 0.12, i / across * 3.4);
                if (i < across && j < around) {
                    const k = j * (across + 1) + i;
                    index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1);
                }
            }
        brim.push(addShell(makeGeometry({ position: [ring, 3], normal: [normal, 3], uv: [uv, 2] }, index), out));
        brim.push(addShell(makeBall([tip[0], tip[1] - 0.05, tip[2]], 0.070 + out * 0.046, out), out));
    }
    return { cloth, fur: mergeGeometries(brim) };
}

function addShell(geometry: BufferGeometry, shell: number) {
    const count = geometry.getAttribute('position').count;
    return geometry.setAttribute('shell', new BufferAttribute(new Float32Array(count).fill(shell), 1));
}

function makeBall([x, y, z]: number[], radius: number, out: number): BufferGeometry {
    const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], around = 18,
        across = 12;
    for (let j = 0; j <= across; j++)
        for (let i = 0; i <= around; i++) {
            const a = i / around * Math.PI * 2, b = j / across * Math.PI, r = Math.sin(b);
            const n = [r * Math.cos(a), Math.cos(b), r * Math.sin(a)];
            position.push(x + n[0] * radius, y + n[1] * radius - out * out * 0.012, z + n[2] * radius);
            normal.push(...n);
            uv.push(i / around * 7, j / across * 3.5);
            if (i < around && j < across) {
                const k = j * (around + 1) + i;
                index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
            }
        }
    return makeGeometry({ position: [position, 3], normal: [normal, 3], uv: [uv, 2] }, index);
}

const getClothParts = (uniforms: ShaderParts['uniforms']): ShaderParts => ({
    name: 'hat',
    uniforms,
    vertexHead: 'varying vec2 vCloth;',
    vertex: /* glsl */`
        vCloth = uv;
        float loose = smoothstep(0.35, 1.0, uv.y);
        transformed += loose * loose * vec3(sin(uTime * 1.3 + position.x * 3.0), 0.4 * sin(uTime * 1.9),
            cos(uTime * 1.1)) * 0.012;`,
    fragmentHead: 'uniform sampler2D uNoise; varying vec2 vCloth;',
    color: /* glsl */`
        vec4 stain = texture2D(uNoise, vCloth * vec2(2.0, 1.1)),
            wear = texture2D(uNoise, vCloth * vec2(5.0, 3.0) + 0.3);
        diffuseColor.rgb = mix(vec3(0.26, 0.014, 0.012), vec3(0.090, 0.008, 0.008), smoothstep(0.3, 0.75, stain.r));
        // Soot and mud at the brim, and threadbare folds
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.030, 0.021, 0.015), 0.75
            * smoothstep(0.50, 0.75, stain.g + 0.25 * (1.0 - vCloth.y) - 0.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.12, 0.09), 0.35 * smoothstep(0.62, 0.85, wear.a));
        vec2 weave = vCloth * vec2(210.0, 260.0);
        float thread = sin(weave.x) * sin(weave.y);
        diffuseColor.rgb *= 0.86 + 0.18 * thread + 0.25 * (wear.b - 0.5);`,
    roughness: 'roughnessFactor = 0.95;',
    normal: /* glsl */`
        vec3 bumps = vec3(wear.r - 0.5, wear.g - 0.5, 0.0) * 0.5 + vec3(cos(weave.x), cos(weave.y), 0.0) * 0.05;
        normal = normalize(normal + bumps);
        float snow = uSnow * smoothstep(0.80, 0.98, inverseTransformDirection(normal, viewMatrix).y + (stain.b - 0.5)
            * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.65, 0.72), snow * 0.9);`,
    // Wool has no gloss
    light: 'reflectedLight.directSpecular *= 0.12;',
    // The nap catches light from behind
    emissive: `totalEmissiveRadiance += vec3(0.10, 0.012, 0.01)
                * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * 0.5;`,
    occlusion: 'ao = 0.45 + 0.55 * smoothstep(0.02, 0.16, vCloth.y);',
});

const getFurParts = (uniforms: ShaderParts['uniforms']): ShaderParts => ({
    name: 'fur',
    uniforms,
    vertexHead: 'attribute float shell; varying float vShell; varying vec2 vFur;',
    vertex: 'vShell = shell; vFur = uv;',
    fragmentHead: 'uniform sampler2D uNoise; varying float vShell; varying vec2 vFur;',
    color: /* glsl */`
        // Clumps of hair that lean the same way
        vec4 clump = texture2D(uNoise, vFur * vec2(0.21, 0.19));
        vec2 at = vFur * vec2(1.0, 1.0) * 6.5 + (clump.rg - 0.5) * (2.0 + vShell * 2.4), cell = floor(at),
            f = fract(at) - 0.5;
        float random = fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5);
        float hair = (0.40 + 0.60 * random) * (0.55 + 0.75 * clump.b);
        float edge = 1.0 - smoothstep(0.30, 0.52, length(f) + vShell * 0.10);
        diffuseColor.a = vShell < 0.04 ? 1.0 : edge * smoothstep(0.0, 0.12, hair - vShell);
        if (diffuseColor.a < 0.12)
            discard;
        diffuseColor.rgb = mix(vec3(0.60, 0.56, 0.48), vec3(0.22, 0.17, 0.12),
            smoothstep(0.42, 0.75, clump.g + 0.12 * random));
        diffuseColor.rgb *= mix(0.22, 1.15, vShell) * (0.8 + 0.4 * random);`,
    roughness: 'roughnessFactor = 0.9;',
    occlusion: 'ao = mix(0.35, 1.0, vShell);',
});

/** A long knitted scarf, wound twice around the neck, whose ends hang. */
function makeScarf(seed: number): BufferGeometry {
    const wound: number[] = [], places: number[] = [], hangs: number[] = [], uv: number[] = [], index: number[] = [];
    const along = 150, around = 12, loops = 2.15, start = 0.80;
    for (let j = 0; j <= along; j++) {
        const t = j / along, turn = 0.30 + t * loops;
        for (let i = 0; i <= around; i++) {
            const a = i / around * Math.PI * 2;
            const fold = 1 + 0.18 * Math.sin(a * 3 + t * 21 + seed) + 0.12 * Math.sin(t * 60 + a);
            wound.push(0, 0.035 + Math.sin(a) * 0.052 * fold, Math.cos(a) * 0.105 * fold);
            places.push(start - t * 0.075 + 0.010 * Math.sin(turn * 6.28 + seed), turn);
            hangs.push(0, 0, 0);
            uv.push(i / around * 0.5, t * 13);
            if (i < around && j < along)
                addQuad(j * (around + 1) + i, around + 1);
        }
    }
    for (const [k, length] of [1.35, 0.95].entries()) {
        const first = wound.length / 3, rows = 34, columns = 10;
        for (let j = 0; j <= rows; j++)
            for (let i = 0; i <= columns; i++) {
                const x = i / columns - 0.5, y = j / rows;
                wound.push(0, 0.075, 0);
                places.push(start - 0.03 - k * 0.02, 0.40 + k * 0.07);
                hangs.push(x * (0.20 + 0.07 * y), y * length, 0.02 * Math.sin(x * 9 + y * 6 + k * 2));
                uv.push(x * 0.5 + 0.5, y * length * 4.4);
                if (i < columns && j < rows)
                    addQuad(first + j * (columns + 1) + i, columns + 1);
            }
    }
    return makeGeometry({ position: [wound, 3], normal: [wound, 3], at: [places, 2], hang: [hangs, 3], uv: [uv, 2] },
        index);

    function addQuad(k: number, row: number) {
        index.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
    }
}

const getScarfParts = (uniforms: ShaderParts['uniforms']): ShaderParts => ({
    name: 'scarf',
    uniforms,
    vertexHead: /* glsl */`
        ${fastenGlsl}
        attribute vec3 hang;
        uniform float uWind;
        varying vec2 vKnit;
        varying float vEnd;`,
    vertex: /* glsl */`
        float down = hang.y;
        transformed = fasten(position, objectNormal);
        if (hang.x != 0.0 || down > 0.0) {
            float wave = uTime * 1.6 + uWind * 2.0 - down * 3.2;
            vec3 out3 = normalize(objectNormal), across = normalize(cross(vec3(0.0, 1.0, 0.0), out3 + vec3(0.001)));
            transformed += across * (hang.x + down * (0.16 + 0.07 * sin(wave * 0.7))) - vec3(0.0, down, 0.0)
                + out3 * (hang.z * 2.5 + down * down * 0.10 + 0.06 * down * sin(wave + hang.x * 7.0));
            objectNormal = normalize(out3 + across * 0.35 * cos(wave + hang.x * 7.0) + across * sin(hang.x * 30.0)
                * 0.3);
        }
        vKnit = uv;
        vEnd = down;`,
    fragmentHead: 'uniform sampler2D uNoise; varying vec2 vKnit; varying float vEnd;',
    color: /* glsl */`
        vec4 stain = texture2D(uNoise, vKnit * vec2(0.6, 0.23)),
            holes = texture2D(uNoise, vKnit * vec2(1.6, 0.42) + 0.17);
        // Stitches look like small Vs
        vec2 stitch = vec2(vKnit.x * 46.0, vKnit.y * 26.0);
        float half2 = abs(fract(stitch.x) - 0.5), v = fract(stitch.y + half2 * 1.1), yarn = sin(v * 3.14159)
            * (0.55 + 0.9 * half2);
        float isStripe = step(0.80, fract(vKnit.y * 0.36));
        diffuseColor.rgb = mix(vec3(0.105, 0.004, 0.004), vec3(0.12, 0.095, 0.06), isStripe);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.024, 0.017), 0.8 * smoothstep(0.42, 0.72, stain.r));
        diffuseColor.rgb *= 0.35 + 0.95 * yarn;
        // Moth holes, and ends in shreds
        float torn = smoothstep(0.75, 1.35, vEnd) * 0.50 + (vEnd > 0.0 ? 0.0 : -0.2);
        float shreds = texture2D(uNoise, vec2(vKnit.x * 2.6, vKnit.y * 0.06 + 0.4)).r;
        if (vEnd > 0.0 && holes.r * 0.7 + shreds * 0.3 < 0.16 + torn)
            discard;`,
    roughness: 'roughnessFactor = 0.95;',
    normal: 'normal = normalize(normal + vec3((half2 - 0.25) * 1.4, (v - 0.5) * 0.8, 0.0) * 0.5);',
    light: 'reflectedLight.directSpecular *= 0.10;',
    occlusion: 'ao = 0.4 + 0.6 * yarn;',
});
