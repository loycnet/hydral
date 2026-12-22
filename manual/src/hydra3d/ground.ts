import {
    type BufferGeometry, IcosahedronGeometry, InstancedMesh, type Material, Matrix4, Mesh, PlaneGeometry, Quaternion,
    Vector3,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { BakedTextures } from './bakeTextures';
import { type Atmosphere, makeMaterial, type ShaderParts } from './materials';

/** Makes the ledge that the hydra stands on, which breaks off toward the camera. */
export function makeGround(atmosphere: Atmosphere, textures: BakedTextures) {
    const geometry: BufferGeometry = new PlaneGeometry(1, 1, 260, 220);
    const parts: ShaderParts = {
        name: 'rock',
        uniforms: { uRock: { value: textures.rock }, uNoise: { value: textures.noise } },
        vertexHead: /* glsl */`
            uniform sampler2D uRock, uNoise;
            vec3 getRock(vec2 p) {
                float broad = textureLod(uNoise, p * 0.045 + 0.13, 1.0).r - 0.5,
                    slabs = textureLod(uRock, p * 0.075, 1.0).a;
                float rough = textureLod(uRock, p * 0.19 + 0.4, 1.0).a, edge = 3.9 + broad * 2.6 + (slabs - 0.5) * 0.9;
                float cliff = smoothstep(0.0, 1.5, p.y - edge),
                    away = smoothstep(3.0, 7.0, length(p - vec2(0.3, -0.6)));
                float y = (slabs - 0.5) * 0.55 + (rough - 0.5) * 0.18 + broad * (0.3 + away * 1.8) - cliff * 5.0;
                // Rocks rise behind the hydra
                y += smoothstep(-6.0, -17.0, p.y) * (2.2 + broad * 6.0) + (slabs - 0.4) * away * 1.0;
                return vec3(p.x, y - 0.10, p.y - cliff * 0.5 * (1.0 - slabs));
            }`,
        // Finer in the middle of the plane
        vertex: /* glsl */`
            vec2 q = position.xy * 2.0, flat2 = vec2(q.x, -q.y) * (0.35 + 0.65 * abs(vec2(q.x, q.y))) * vec2(26.0,
                17.0) + vec2(1.0, -6.5);
            transformed = getRock(flat2);
            vec3 dx = getRock(flat2 + vec2(0.06, 0.0)) - transformed,
                dz = getRock(flat2 + vec2(0.0, 0.06)) - transformed;
            objectNormal = normalize(cross(dz, dx));`,
        fragmentHead: /* glsl */`
            uniform sampler2D uRock, uNoise;`,
        color: /* glsl */`
            vec3 n = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)), w = pow(abs(n), vec3(4.0));
            w /= w.x + w.y + w.z;
            vec4 x = texture2D(uRock, vWorld.zy * 0.30), y = texture2D(uRock, vWorld.xz * 0.30),
                z = texture2D(uRock, vWorld.xy * 0.30);
            vec4 fine = texture2D(uRock, vWorld.xz * 1.3 + vWorld.y * 0.7),
                broad = texture2D(uNoise, vWorld.xz * 0.11 + vWorld.y * 0.07);
            vec3 bump = vec3(0.0, x.y - 0.5, x.x - 0.5) * w.x + vec3(y.x - 0.5, 0.0, y.y - 0.5) * w.y
                + vec3(z.xy - 0.5, 0.0) * w.z;
            bump = bump * 1.7 + vec3(fine.x - 0.5, 0.0, fine.y - 0.5) * 0.9;
            float open = dot(vec3(x.b, y.b, z.b), w) * mix(0.6, 1.0, fine.b), id = dot(vec3(x.a, y.a, z.a), w);
            diffuseColor.rgb = mix(vec3(0.030, 0.031, 0.033), vec3(0.105, 0.098, 0.088), smoothstep(0.35, 0.9, open))
                * (0.5 + 0.9 * id);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.050, 0.028), smoothstep(0.50, 0.72, broad.g) * 0.6);
            float puddle = smoothstep(0.52, 0.66, broad.b * 0.6 + (1.0 - open) * 0.45) * smoothstep(0.75, 0.95, n.y)
                * uWet;`,
        roughness: 'roughnessFactor = mix(mix(0.82, 0.42, uWet * smoothstep(0.35, 0.6, broad.r)), 0.06, puddle);',
        normal: /* glsl */`
            normal = normalize(normal + mat3(viewMatrix) * bump * (1.0 - 0.94 * puddle));
            diffuseColor.rgb *= mix(1.0, 0.35, puddle);
            float up = inverseTransformDirection(normal, viewMatrix).y;
            float snow = uSnow * smoothstep(0.50, 0.78, up * 0.7 + broad.r * 0.65 + open * 0.2 - 0.22)
                * smoothstep(0.35, 0.65, n.y)
                * smoothstep(-1.5, -0.5, vWorld.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.66, 0.75) * (0.75 + 0.25 * open), snow);
            roughnessFactor = mix(roughnessFactor, 0.72, snow);`,
        occlusion: 'ao = mix(open, 1.0, snow * 0.7);',
    };
    const material: Material = makeMaterial(atmosphere, parts);
    const boulder = makeBoulder(), boulderMaterial = makeMaterial(atmosphere,
        { ...parts, name: 'boulder', vertexHead: '', vertex: '' });
    const boulders = placeBoulders(boulder, boulderMaterial);
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return {
        objects: [mesh, boulders],
        dispose() {
            for (const item of [geometry, material, boulder, boulderMaterial, boulders])
                item.dispose();
        },
    };
}

/** Pseudo-random numbers that are the same at each visit. */
const random = (n: number) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5453) % 1;

/** A stone with flat broken faces: a ball that planes have cut. */
function makeBoulder(): BufferGeometry {
    const geometry = new IcosahedronGeometry(1, 11), position = geometry.getAttribute('position'), p = new Vector3();
    const planes = Array.from({ length: 17 }, (_, i) => {
        const up = 1 - 2 * (i + 0.5) / 17, turn = i * 2.4 + random(i), flat = Math.sqrt(1 - up * up);
        return { normal: new Vector3(Math.cos(turn) * flat, up, Math.sin(turn) * flat), distance: 0.62
            + random(i + 40) * 0.3 };
    });
    for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).normalize();
        const cut = Math.min(...planes.map(({ normal, distance }) => distance / Math.max(0.05, normal.dot(p))), 1.05);
        p.multiplyScalar(cut + 0.02 * Math.sin(p.x * 23 + p.y * 17) * Math.sin(p.z * 19));
        position.setXYZ(i, p.x, p.y, p.z);
    }
    // Shared corners make the faces smooth, and leave the edges between the planes sharp
    geometry.deleteAttribute('normal');
    geometry.deleteAttribute('uv');
    const stone = mergeVertices(geometry, 1e-3);
    geometry.dispose();
    stone.computeVertexNormals();
    return stone;
}

/** Scatters stones around the hydra, but not under it. */
function placeBoulders(geometry: BufferGeometry, material: Material): InstancedMesh {
    const count = 54, mesh = new InstancedMesh(geometry, material, count), matrix = new Matrix4(),
        turn = new Quaternion();
    for (let i = 0; i < count; i++) {
        const angle = random(i) * Math.PI * 2, isPebble = i % 3 === 0, far = isPebble ? 2.5 + random(i + 9) * 2 : 4.0
            + random(i + 9) * 6;
        const at = new Vector3(0.4 + Math.sin(angle) * far * 1.1, 0, -0.9 + Math.cos(angle) * far * 0.85);
        const size = isPebble ? 0.08 + random(i + 5) * 0.16 : 0.25 + random(i + 5) ** 2 * 0.9 * Math.min(1.6, far / 5);
        at.y = -size * 0.12;
        turn.set(random(i + 1) - 0.5, random(i + 2) - 0.5, random(i + 3) - 0.5, random(i + 4) - 0.5).normalize();
        matrix.compose(at, turn, new Vector3(size * (0.8 + random(i + 6) * 0.6), size * (0.6 + random(i + 7) * 0.5),
            size));
        // The ledge breaks off before the camera
        mesh.setMatrixAt(i, at.z < 3.2 ? matrix : matrix.makeScale(0, 0, 0));
    }
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}
