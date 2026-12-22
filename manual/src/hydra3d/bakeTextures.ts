import {
    HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh,
    OrthographicCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, type Texture,
    UnsignedByteType, WebGLRenderTarget, type WebGLRenderer,
} from 'three';

import { compileShaders } from './compileShaders';
import { noiseGlsl } from './glsl';

/** Tiling textures: the normal's x and y, the height (or openness), and a random number per scale.
 */
export interface BakedTextures {
    /** The whole skin of a neck: around it, and from the body to the head. */
    neck: Texture;
    /** Small pebbled scales, wrinkles and pores. */
    skin: Texture;
    rock: Texture;
    /** Four unrelated smooth noises. */
    noise: Texture;
    dispose(): void;
}

/** Draws the scene's textures on the GPU, yielding while their shaders compile. */
export async function bakeTextures(renderer: WebGLRenderer, detail: number,
    signal?: AbortSignal): Promise<BakedTextures> {
    const baker = makeBaker(renderer, signal);
    try {
        const size = 1024 * detail;
        const noise = await baker.bake(noiseShader, 256, 256);
        const skin = await baker.bakeRelief(skinShader, size, size, 5);
        const rock = await baker.bakeRelief(rockShader, size, size, 9);
        const neck = await baker.bakeRelief(neckShader, size, size * 2, 11);
        const targets = [noise, skin, rock, neck];
        return {
            noise: noise.texture, skin: skin.texture, rock: rock.texture, neck: neck.texture,
            dispose() {
                for (const target of targets)
                    target.dispose();
            },
        };
    } catch (error) {
        baker.disposeTargets();
        throw error;
    } finally {
        baker.dispose();
    }
}

function makeBaker(renderer: WebGLRenderer, signal?: AbortSignal) {
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1), plane = new PlaneGeometry(2, 2);
    const targets: WebGLRenderTarget[] = [];
    return { bake, bakeRelief, dispose: () => plane.dispose(),
        disposeTargets: () => targets.forEach(target => target.dispose()) };

    /** Turns a shader that draws a height (and a random number) into a normal map. */
    async function bakeRelief(shader: string, width: number, height: number, strength: number) {
        const heights = await bake(shader, width, height, true);
        const relief = await bake(reliefShader, width, height, false,
            { uHeight: heights.texture, uStrength: strength });
        heights.dispose();
        return relief;
    }

    async function bake(shader: string, width: number, height: number, isHalfFloat = false,
        uniforms: Record<string, unknown> = {}) {
        signal?.throwIfAborted();
        const target = new WebGLRenderTarget(width, height, {
            type: isHalfFloat ? HalfFloatType : UnsignedByteType, format: RGBAFormat, depthBuffer: false,
            wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: !isHalfFloat, magFilter: LinearFilter,
            minFilter: isHalfFloat ? LinearFilter : LinearMipmapLinearFilter,
            anisotropy: isHalfFloat ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy()),
        });
        targets.push(target);
        const material = new ShaderMaterial({
            uniforms: Object.fromEntries(Object.entries({ uSize: [width, height], ...uniforms })
                .map(([name, value]) => [name, { value }])),
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
            fragmentShader: `varying vec2 vUv; uniform vec2 uSize; ${noiseGlsl} ${shader}`,
            depthTest: false, toneMapped: false,
        });
        const mesh = new Mesh(plane, material);
        mesh.frustumCulled = false;
        try {
            // The program depends on the target, so it must be set before compiling too
            renderer.setRenderTarget(target);
            const compiling = compileShaders(renderer, mesh, camera, undefined, signal);
            renderer.setRenderTarget(null);
            await compiling;
            signal?.throwIfAborted();
            renderer.setRenderTarget(target);
            renderer.render(mesh, camera);
            renderer.setRenderTarget(null);
            return target;
        } finally {
            renderer.setRenderTarget(null);
            material.dispose();
        }
    }
}

const reliefShader = /* glsl */`
uniform sampler2D uHeight;
uniform float uStrength;
void main() {
    vec2 texel = 1.0 / uSize;
    #define at(x, y) texture2D(uHeight, vUv + vec2(x, y) * texel).r
    float c = at(0, 0), dx = at(1, 0) - at(-1, 0), dy = at(0, 1) - at(0, -1);
    // How much lower the point is than its surroundings, at two scales
    float around = 0.0;
    for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.4, r = 2.0 + float(i) * 1.5;
        around += texture2D(uHeight, vUv + vec2(cos(a), sin(a)) * r * texel).r;
    }
    float open = clamp(0.72 + (c - around / 12.0) * 3.2, 0.0, 1.0);
    vec2 n = -vec2(dx, dy) * uStrength * uSize.x / 1024.0;
    n /= sqrt(1.0 + dot(n, n));
    gl_FragColor = vec4(n * 0.5 + 0.5, open, texture2D(uHeight, vUv).g);
}`;

const noiseShader = /* glsl */`
void main() {
    vec2 p = vUv * 8.0, period = vec2(8.0);
    gl_FragColor = vec4(tileFbm(p, period, 5), tileFbm(p + 31.7, period, 5), tileFbm(p * 2.0 + 77.1, period * 2.0, 4),
        tileFbm(p * 4.0 + 13.3, period * 4.0, 3));
    gl_FragColor = clamp((gl_FragColor - 0.5) * 1.7 + 0.5, 0.0, 1.0);
}`;

const skinShader = /* glsl */`
void main() {
    vec2 bend = vec2(tileFbm(vUv * 6.0, vec2(6), 3), tileFbm(vUv * 6.0 + 9.0, vec2(6), 3)) - 0.5;
    vec3 big = tileCells(vUv * 22.0 + bend * 2.2, vec2(22), 0.85),
        small = tileCells(vUv * 58.0 + bend * 4.0, vec2(58), 0.9);
    float isBig = smoothstep(0.42, 0.56, tileFbm(vUv * 5.0 + 3.0, vec2(5), 3));
    float scales = mix(0.55 * smoothstep(0.0, 0.3, small.x), smoothstep(0.0, 0.26, big.x), isBig);
    float wrinkles = 1.0 - abs(tileFbm(vUv * vec2(9, 26) + bend * 3.0, vec2(9, 26), 4) * 2.0 - 1.0);
    float pores = tileFbm(vUv * 90.0, vec2(90), 2);
    float height = scales * 0.34 - smoothstep(0.86, 1.0, wrinkles) * 0.3 + pores * 0.12;
    gl_FragColor = vec4(height, mix(small.z, big.z, isBig), 0.0, 1.0);
}`;

const rockShader = /* glsl */`
void main() {
    vec2 bend = vec2(tileFbm(vUv * 5.0, vec2(5), 4), tileFbm(vUv * 5.0 + 4.0, vec2(5), 4)) - 0.5;
    float rough = tileFbm(vUv * 7.0 + bend, vec2(7), 7);
    vec3 slabs = tileCells(vUv * 5.0 + bend * 1.6, vec2(5), 0.95);
    float cracks = mix(smoothstep(0.0, 0.05, slabs.x), 1.0, smoothstep(0.40, 0.62, rough + bend.x * 0.3));
    float height = rough * 0.34 + 0.30 + tileFacets(vUv * 6.0 + bend * 1.2, vec2(6), 1.3) * 0.24
        + tileFacets(vUv * 15.0 + bend * 3.0, vec2(15), 1.5) * 0.13 + tileFacets(vUv * 38.0 + bend * 6.0, vec2(38),
            1.6) * 0.05
        - (1.0 - cracks) * 0.16 + tileFbm(vUv * 120.0, vec2(120), 3) * 0.07;
    // The height itself, for the ground's vertices
    gl_FragColor = vec4(height, height, 0.0, 1.0);
}`;

/** x goes around the neck from its back, and y from the body to the head. */
const neckShader = /* glsl */`
/** The scale that lies on top at p: its height, its random number, and the distance to its edge.
 */
vec3 getScale(vec2 p, vec2 period) {
    vec3 top = vec3(0.0, 0.0, 0.0);
    float row = floor(p.y);
    // A scale covers the one nearer to the body, so the row nearest to the head wins
    for (int k = 2; k >= -1; k--) {
        float r = row + float(k), shift = mod(r, 2.0) * 0.5, column = floor(p.x - shift + 0.5);
        for (int j = -1; j <= 1; j++) {
            vec2 cell = mod(vec2(column + float(j), r), period), random = hash2(cell + 7.0);
            vec2 q = p - vec2(column + float(j) + shift + (random.x - 0.5) * 0.22, r + (random.y - 0.5) * 0.24);
            // From the root (0) to the pointed tip (1), which lies toward the body
            float along = 0.35 - q.y * 0.62, size = 0.90 + 0.20 * hash1(cell + 3.0);
            float halfWidth = 0.62 * size * sqrt(clamp(1.0 - pow(clamp(along, 0.0, 1.0), 2.4), 0.0, 1.0));
            float inside = min(halfWidth - abs(q.x), min(along, 1.0 - along) * 1.6);
            if (inside > 0.0 && along > 0.0) {
                float keel = max(0.0, 1.0 - abs(q.x) * 6.0) * 0.12 * smoothstep(0.1, 0.4, along);
                float rounding = smoothstep(0.0, 0.16, inside);
                return vec3(0.18 + along * 0.55 + keel - (1.0 - rounding) * 0.16 - q.x * q.x * 0.5
                    + (hash1(cell + 5.0) - 0.5) * 0.16, hash1(cell + 11.0), inside);
            }
        }
    }
    return top;
}
void main() {
    vec2 bend = vec2(tileFbm(vUv * vec2(5, 14), vec2(5, 14), 3),
        tileFbm(vUv * vec2(5, 14) + 9.0, vec2(5, 14), 3)) - 0.5;
    // 0 on the back, 1 in the middle of the belly
    float fromBack = abs(fract(vUv.x + 0.5) - 0.5) * 2.0;
    vec3 scale = getScale(vUv * vec2(26, 92) + bend * vec2(0.7, 0.7), vec2(26, 92));
    vec3 small = getScale(vUv * vec2(44, 150) + bend * vec2(1.2, 1.2), vec2(44, 150));
    float isSmall = smoothstep(0.50, 0.60, fromBack + bend.x * 0.25);
    float height = mix(scale.x, small.x * 0.55 + 0.1, isSmall), id = mix(scale.y, small.y, step(0.5, isSmall));
    // The belly's broad plates, which overlap toward the body too
    float across = (fromBack - 0.72) / 0.28, plateAt = vUv.y * 36.0 + bend.y * 0.6 - (1.0 - across) * (1.0 - across)
        * 0.35;
    float f = fract(plateAt), plateId = hash1(vec2(mod(floor(plateAt), 36.0), 3.0));
    float plate = 0.42 + 0.5 * (1.0 - f) * smoothstep(0.0, 0.10, f) - 0.2 * (1.0 - smoothstep(0.0, 0.12, f))
        + (tileFbm(vUv * vec2(60, 40), vec2(60, 40), 3) - 0.5) * 0.16 + (plateId - 0.5) * 0.14
        // A crease down the middle, and nicks
        - 0.16 * smoothstep(0.10, 0.0, abs(fromBack - 1.0) + bend.y * 0.05)
        - 0.20 * smoothstep(0.62, 0.75, tileFbm(vUv * vec2(18, 60) + 5.0, vec2(18, 60), 3));
    float isPlate = smoothstep(0.0, 0.05, across + (plateId - 0.5) * 0.08);
    height = mix(height, plate, isPlate);
    id = mix(id, plateId, step(0.5, isPlate));
    // Grooves between folds of skin, and a few old cuts
    float folds = 1.0 - abs(tileFbm(vUv * vec2(4, 26) + bend * 1.5, vec2(4, 26), 3) * 2.0 - 1.0);
    height -= smoothstep(0.90, 1.0, folds) * 0.22;
    height += (tileFbm(vUv * vec2(150, 420), vec2(150, 420), 2) - 0.5) * 0.10;
    gl_FragColor = vec4(height, id, 0.0, 1.0);
}`;
