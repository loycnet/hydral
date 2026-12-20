import * as THREE from 'three';

/** Procedural normal-map textures built into `@holders/three` with zero external asset fetches. */
export type BumpTextureKind = 'plaster' | 'fabric' | 'brushed' | 'grain' | 'leather' | 'none';

/** Lighting mood preset: switches between light mode and dark mode by changing room lighting and
 *  text CSS tokens while keeping the same physical surface albedo. */
export type LightingMode = 'light' | 'dark';

/** Describes a light mounted on an edge of `<ThreeStage>` or a 3D container. */
export interface EdgeLightSpec {
    /** Optional stable key for diffing. */
    id?: string;
    /** Which edge of the container the lamp mounts onto. */
    edge: 'top' | 'bottom' | 'left' | 'right';
    /** Position along that edge in `0..1` (e.g. `0.25` is 25% from left or top). */
    position: number;
    /** Light emitter shape: `'point'` (localized sconce) or `'tube'` (long `RectAreaLight` strip). */
    kind?: 'point' | 'tube';
    /** For `'tube'` lights: fraction of the container edge covered by the tube (`0..1`, default 0.66). */
    length?: number;
    /** For `'tube'` lights: emitter strip thickness in CSS pixels (default 12). */
    thickness?: number;
    /** Emitted light color (CSS color string, e.g. `'#ffdcb5'`). */
    color?: string;
    /** Light intensity (scaled appropriately for point or tube lights). */
    intensity?: number;
    /** How far in front of the container (`+Z`, in CSS pixels) the lamp sits (default 28). */
    zOffset?: number;
    /** Maximum attenuation distance in CSS pixels for `'point'` lights (default 480). */
    distance?: number;
    /** Whether to draw the physical 3D lamp housing on the front bezel layer (default true). */
    visible?: boolean;
}

/** Material and depth options for a Layer 1 WebGL surface registered behind an HTML element. */
export interface SurfaceMaterialOptions {
    /** Base surface albedo color (default `'#d4d9e0'`, neutral so room lighting drives light/dark). */
    color?: string;
    /** Procedural normal-map relief kind (default `'grain'`). */
    bumpKind?: BumpTextureKind;
    /** Strength of the surface relief (`normalScale`, default `0.7`). */
    bumpScale?: number;
    /** Optional URL of an external normal map image to load instead of a procedural one. */
    normalMapUrl?: string;
    /** Size in CSS pixels of one tiled repeat of the texture (default `192`). */
    tileSizePx?: number;
    /** PBR surface roughness in `0..1` (lower = sharper specular glints; default `0.42`). */
    roughness?: number;
    /** PBR surface metalness in `0..1` (default `0.08`). */
    metalness?: number;
    /** Opacity in `0..1` (default `1`). */
    opacity?: number;
    /** Z offset in CSS pixels relative to the stage plane (`z = 0`, negative recesses behind). */
    zOffset?: number;
    /** Whether scrolling inside this surface shifts the texture UV to follow the content. */
    scrollSync?: boolean;
    /** Lights mounted on this container's own edges: `'auto'` adds a default top pair, or pass an
     *  explicit list of `EdgeLightSpec`s, or `false` for none. */
    lights?: 'auto' | readonly EdgeLightSpec[] | false;
}

/** Room lighting + text token configuration for `'light'` and `'dark'` modes. */
export interface LightingPreset {
    ambientColor: string;
    ambientIntensity: number;
    fillColor: string;
    fillIntensity: number;
    sconceMultiplier: number;
    stageBackground: string;
    bezelColor: string;
    cssVars: Record<string, string>;
}

/** Built-in Light Mode and Dark Mode lighting presets. Surfaces share the same neutral albedo, so
 *  switching modes transforms the look purely through room lighting and text/border CSS tokens. */
export const LIGHTING_PRESETS: Record<LightingMode, LightingPreset> = {
    light: {
        ambientColor: '#eef2f7',
        ambientIntensity: 0.88,
        fillColor: '#ffffff',
        fillIntensity: 0.36,
        sconceMultiplier: 0.48,
        stageBackground: '#cdd4de',
        bezelColor: '#3a424e',
        cssVars: {
            '--h-text': '#1f2328',
            '--h-muted': '#525b65',
            '--h-line': '#8894a2',
            '--h-field': 'rgba(255, 255, 255, 0.78)',
            '--h-accent': '#0b63c5',
            '--h-accent-text': '#ffffff',
            '--h-background': 'transparent',
            '--h-btn-default': '#dfe4ec',
            '--h-btn-default-text': '#1f2328',
        },
    },
    dark: {
        ambientColor: '#26344a',
        ambientIntensity: 0.38,
        fillColor: '#9ec2f5',
        fillIntensity: 0.22,
        sconceMultiplier: 1.15,
        stageBackground: '#141923',
        bezelColor: '#222832',
        cssVars: {
            '--h-text': '#e6edf3',
            '--h-muted': '#a4b4c6',
            '--h-line': '#526175',
            '--h-field': 'rgba(22, 28, 38, 0.74)',
            '--h-accent': '#58a6ff',
            '--h-accent-text': '#0d1117',
            '--h-background': 'transparent',
            '--h-btn-default': '#2b3442',
            '--h-btn-default-text': '#e6edf3',
        },
    },
};

/** Default fluorescent-tube bezel lights mounted along the top and bottom edges of `<ThreeStage>`. */
export const DEFAULT_STAGE_LIGHTS: readonly EdgeLightSpec[] = [
    {
        id: 'stage-top-tube', edge: 'top', position: 0.5, kind: 'tube', length: 0.72, thickness: 14,
        color: '#ffe3c4', intensity: 1.85, zOffset: 38,
    },
    {
        id: 'stage-bottom-tube', edge: 'bottom', position: 0.5, kind: 'tube', length: 0.66, thickness: 14,
        color: '#bfd9ff', intensity: 1.25, zOffset: 38,
    },
];

/** Default localized edge lights mounted when a container asks for `lights: 'auto'`. */
export const DEFAULT_CONTAINER_LIGHTS: readonly EdgeLightSpec[] = [
    {
        id: 'auto-top-left', edge: 'top', position: 0.24,
        color: '#ffe4c4', intensity: 0.58, zOffset: 22, distance: 440,
    },
    {
        id: 'auto-top-right', edge: 'top', position: 0.76,
        color: '#d4e7ff', intensity: 0.5, zOffset: 22, distance: 440,
    },
];

const normalTextureCache = new Map<string, THREE.DataTexture>();
const externalTextureCache = new Map<string, THREE.Texture>();
let textureLoader: THREE.TextureLoader | undefined;

/** Returns a cached, tileable tangent-space `THREE.DataTexture` normal map for `kind`. Pure JS
 *  heightfield generation works identically in browsers and jsdom with no external image files. */
export function getProceduralNormalTexture(kind: Exclude<BumpTextureKind, 'none'>,
                                           size = 128, seed = 1337): THREE.DataTexture {
    const key = `${kind}:${size}:${seed}`;
    let texture = normalTextureCache.get(key);
    if (!texture) {
        const heights = generateHeightField(kind, size, seed);
        const rgba = buildNormalMapData(heights, size, getNormalStrength(kind));
        texture = new THREE.DataTexture(rgba, size, size, THREE.RGBAFormat);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.generateMipmaps = true;
        texture.needsUpdate = true;
        normalTextureCache.set(key, texture);
    }
    return texture;
}

/** Creates a PBR `THREE.MeshStandardMaterial` configured from `options`. Caller owns disposal of
 *  the material (shared cached textures are never disposed by individual materials). */
export function createSurfaceMaterial(options: SurfaceMaterialOptions = {}): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial();
    updateSurfaceMaterial(material, options);
    return material;
}

/** Updates an existing `THREE.MeshStandardMaterial` in place from `options`. */
export function updateSurfaceMaterial(material: THREE.MeshStandardMaterial,
                                      options: SurfaceMaterialOptions): void {
    const color = options.color ?? '#d4d9e0';
    const roughness = options.roughness ?? 0.42;
    const metalness = options.metalness ?? 0.08;
    const opacity = options.opacity ?? 1;
    const bumpKind = options.bumpKind ?? 'grain';
    const bumpScale = options.bumpScale ?? 0.7;

    material.color.set(color);
    material.roughness = roughness;
    material.metalness = metalness;
    material.opacity = opacity;
    const nextTransparent = opacity < 1;
    if (material.transparent !== nextTransparent) {
        material.transparent = nextTransparent;
        material.needsUpdate = true;
    }

    const nextNormal = resolveNormalTexture(bumpKind, options.normalMapUrl);
    if (material.normalMap !== nextNormal) {
        material.normalMap = nextNormal;
        material.needsUpdate = true;
    }
    material.normalScale.set(bumpScale, bumpScale);
}

/** Resolves a container's `lights` option into concrete `EdgeLightSpec`s. */
export function resolveContainerLights(lights: SurfaceMaterialOptions['lights']): readonly EdgeLightSpec[] {
    if (!lights) {
        return [];
    }
    return lights === 'auto' ? DEFAULT_CONTAINER_LIGHTS : lights;
}

function resolveNormalTexture(kind: BumpTextureKind, url: string | undefined): THREE.Texture | null {
    if (url) {
        let loaded = externalTextureCache.get(url);
        if (!loaded) {
            textureLoader ??= new THREE.TextureLoader();
            loaded = textureLoader.load(url);
            loaded.wrapS = THREE.RepeatWrapping;
            loaded.wrapT = THREE.RepeatWrapping;
            externalTextureCache.set(url, loaded);
        }
        return loaded;
    }
    return kind === 'none' ? null : getProceduralNormalTexture(kind);
}

function getNormalStrength(kind: Exclude<BumpTextureKind, 'none'>): number {
    switch (kind) {
        case 'plaster': return 2.8;
        case 'fabric': return 2.4;
        case 'brushed': return 1.8;
        case 'grain': return 1.6;
        case 'leather': return 3.2;
    }
}

/** Generates a seamlessly tileable `size x size` heightfield in `[0, 1]` for each texture kind. */
function generateHeightField(kind: Exclude<BumpTextureKind, 'none'>, size: number, seed: number): Float32Array {
    const out = new Float32Array(size * size);
    if (kind === 'plaster') {
        fillPlaster(out, size, seed);
    } else if (kind === 'fabric') {
        fillFabric(out, size, seed);
    } else if (kind === 'brushed') {
        fillBrushed(out, size, seed);
    } else if (kind === 'grain') {
        fillGrain(out, size, seed);
    } else {
        fillLeather(out, size, seed);
    }
    return out;
}

function fillPlaster(out: Float32Array, size: number, seed: number): void {
    const octaves = [
        { freq: 4, amp: 0.45, offset: 11 },
        { freq: 8, amp: 0.28, offset: 37 },
        { freq: 16, amp: 0.17, offset: 73 },
        { freq: 32, amp: 0.10, offset: 131 },
    ];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let sum = 0;
            for (const o of octaves) {
                sum += sampleTileableNoise((x / size) * o.freq, (y / size) * o.freq, o.freq, seed + o.offset) * o.amp;
            }
            out[y * size + x] = sum;
        }
    }
}

function fillFabric(out: Float32Array, size: number, seed: number): void {
    const threads = 16;
    for (let y = 0; y < size; y++) {
        const ty = (y / size) * threads;
        const row = Math.floor(ty);
        for (let x = 0; x < size; x++) {
            const tx = (x / size) * threads;
            const col = Math.floor(tx);
            const fx = tx - col;
            const fy = ty - row;
            const warpOver = (row + col) % 2 === 0;
            const warp = Math.sin(fx * Math.PI);
            const weft = Math.sin(fy * Math.PI);
            const weave = warpOver ? Math.max(warp * 0.9, weft * 0.45) : Math.max(weft * 0.9, warp * 0.45);
            const fuzz = sampleTileableNoise((x / size) * 32, (y / size) * 32, 32, seed + 5) * 0.14;
            out[y * size + x] = weave * 0.86 + fuzz;
        }
    }
}

function fillBrushed(out: Float32Array, size: number, seed: number): void {
    for (let y = 0; y < size; y++) {
        const rowJitter = hash2d(0, y, seed + 19) * 0.45;
        for (let x = 0; x < size; x++) {
            const longStreak = sampleTileableNoise((x / size) * 4, (y / size) * 64, 64, seed + 3) * 0.45;
            const fineStreak = sampleTileableNoise((x / size) * 8, (y / size) * 128, 128, seed + 97) * 0.2;
            out[y * size + x] = Math.min(1, rowJitter * 0.35 + longStreak + fineStreak);
        }
    }
}

function fillGrain(out: Float32Array, size: number, seed: number): void {
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const coarse = sampleTileableNoise((x / size) * 16, (y / size) * 16, 16, seed + 17) * 0.35;
            const fine = sampleTileableNoise((x / size) * 48, (y / size) * 48, 48, seed + 53) * 0.45;
            const micro = hash2d(x, y, seed + 89) * 0.2;
            out[y * size + x] = coarse + fine + micro;
        }
    }
}

function fillLeather(out: Float32Array, size: number, seed: number): void {
    const cells = 12;
    const pointsX = new Float32Array(cells * cells);
    const pointsY = new Float32Array(cells * cells);
    for (let cy = 0; cy < cells; cy++) {
        for (let cx = 0; cx < cells; cx++) {
            const i = cy * cells + cx;
            pointsX[i] = cx + 0.15 + hash2d(cx, cy, seed + 1) * 0.7;
            pointsY[i] = cy + 0.15 + hash2d(cx, cy, seed + 2) * 0.7;
        }
    }
    for (let y = 0; y < size; y++) {
        const gy = (y / size) * cells;
        const baseY = Math.floor(gy);
        for (let x = 0; x < size; x++) {
            const gx = (x / size) * cells;
            const baseX = Math.floor(gx);
            let d1 = 9, d2 = 9;
            for (let oy = -1; oy <= 1; oy++) {
                const ny = (baseY + oy + cells) % cells;
                for (let ox = -1; ox <= 1; ox++) {
                    const nx = (baseX + ox + cells) % cells;
                    const idx = ny * cells + nx;
                    const px = pointsX[idx] + (baseX + ox - nx);
                    const py = pointsY[idx] + (baseY + oy - ny);
                    const dist = Math.hypot(gx - px, gy - py);
                    if (dist < d1) {
                        d2 = d1;
                        d1 = dist;
                    } else if (dist < d2) {
                        d2 = dist;
                    }
                }
            }
            // Creases where d2 - d1 is small; rounded domes inside each pebble
            const pebble = Math.min(1, Math.sqrt(Math.max(0, d2 - d1) * 2.2));
            const micro = sampleTileableNoise((x / size) * 32, (y / size) * 32, 32, seed + 41) * 0.12;
            out[y * size + x] = pebble * 0.88 + micro;
        }
    }
}

/** Converts a tileable heightfield into an RGBA tangent-space normal map (`+Z` out of surface). */
function buildNormalMapData(heights: Float32Array, size: number, strength: number): Uint8Array {
    const rgba = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
        const ym = (y - 1 + size) % size;
        const yp = (y + 1) % size;
        for (let x = 0; x < size; x++) {
            const xm = (x - 1 + size) % size;
            const xp = (x + 1) % size;
            const dx = (heights[y * size + xp] - heights[y * size + xm]) * 0.5 * strength;
            const dy = (heights[yp * size + x] - heights[ym * size + x]) * 0.5 * strength;
            const len = Math.hypot(-dx, dy, 1);
            const nx = -dx / len;
            const ny = dy / len;
            const nz = 1 / len;
            const i = (y * size + x) * 4;
            rgba[i] = Math.round((nx * 0.5 + 0.5) * 255);
            rgba[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
            rgba[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
            rgba[i + 3] = 255;
        }
    }
    return rgba;
}

function sampleTileableNoise(x: number, y: number, period: number, seed: number): number {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smoothstep(x - x0);
    const fy = smoothstep(y - y0);
    const x0w = ((x0 % period) + period) % period;
    const x1w = (x0w + 1) % period;
    const y0w = ((y0 % period) + period) % period;
    const y1w = (y0w + 1) % period;
    const v00 = hash2d(x0w, y0w, seed);
    const v10 = hash2d(x1w, y0w, seed);
    const v01 = hash2d(x0w, y1w, seed);
    const v11 = hash2d(x1w, y1w, seed);
    const top = v00 + (v10 - v00) * fx;
    const bottom = v01 + (v11 - v01) * fx;
    return top + (bottom - top) * fy;
}

function smoothstep(t: number): number {
    return t * t * (3 - 2 * t);
}

function hash2d(x: number, y: number, seed: number): number {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
