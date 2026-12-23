import * as THREE from 'three';

/** Procedural surface textures built into `@loyc/hydral-html-3d` with zero external asset fetches. */
export type BumpTextureKind = 'plaster' | 'fabric' | 'brushed' | 'grain' | 'leather' | 'wood' | 'marble' | 'none';

/** Lighting mood preset: switches between light mode and dark mode by changing room lighting and
 *  text CSS tokens while keeping the same physical surface albedo. */
export type LightingMode = 'light' | 'dark';

/** Describes a light mounted on an edge of `<Stage3d>` or a 3D container. */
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
    /** Base surface albedo tint (defaults to `'#ffffff'` for patterned materials `'wood'` and
     *  `'marble'` that supply their own albedo map, or `'#d4d9e0'` for relief-only textures). */
    color?: string;
    /** Procedural surface texture kind (normal relief plus an albedo map for `'wood'` and
     *  `'marble'`; default `'grain'`). */
    bumpKind?: BumpTextureKind;
    /** Strength of the surface relief (`normalScale`, default `0.7`). */
    bumpScale?: number;
    /** Optional URL of an external normal map image to load instead of a procedural one. */
    normalMapUrl?: string;
    /** Size in CSS pixels of one tiled repeat of the texture (defaults to `112` for `'plaster'`,
     *  `288` for `'wood'`, and `192` otherwise). */
    tileSizePx?: number;
    /** Integer seed for procedural texture variation (default `1337`). */
    seed?: number;
    /** PBR surface roughness in `0..1` (lower = sharper specular glints; defaults to `0.24` for
     *  `'marble'` and `0.42` otherwise). */
    roughness?: number;
    /** PBR surface metalness in `0..1` (default `0.08`). */
    metalness?: number;
    /** Opacity in `0..1` (default `1`). */
    opacity?: number;
    /** Z offset in CSS pixels relative to the stage plane (`z = 0`, negative recesses behind). */
    zOffset?: number;
    /** Whether recessed containers (`zOffset < 0`) also apply matching off-axis HTML parallax
     *  (`translate3d`) to their content so widgets glide with their 3D backdrop (default `true`). */
    recessHtml?: boolean;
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
    /** World-space position of the directional fill light (more oblique in light mode so surface
     *  relief stays clearly visible without washing out into flat gray). */
    fillPosition: readonly [number, number, number];
    sconceMultiplier: number;
    stageBackground: string;
    /** Flat 2D background color used when `<Stage3d>` runs in WebGL fallback mode. */
    fallbackBackground: string;
    /** Flat 2D CSS variables used when `<Stage3d>` runs in WebGL fallback mode. */
    fallbackCssVars: Record<string, string>;
    bezelColor: string;
    cssVars: Record<string, string>;
}

/** Built-in Light Mode and Dark Mode lighting presets. Surfaces share the same neutral albedo, so
 *  switching modes transforms the look purely through room lighting and text/border CSS tokens. */
export const LIGHTING_PRESETS: Record<LightingMode, LightingPreset> = {
    light: {
        ambientColor: '#eef2f7',
        ambientIntensity: 1.55,
        fillColor: '#fffdf9',
        fillIntensity: 5.6,
        fillPosition: [-480, 520, 280],
        sconceMultiplier: 0.65,
        stageBackground: '#dde3ea',
        fallbackBackground: '#f3f5f8',
        fallbackCssVars: {
            '--h-text': '#1f2328',
            '--h-muted': '#57606a',
            '--h-line': '#c8d1dc',
            '--h-field': '#ffffff',
            '--h-accent': '#0b63c5',
            '--h-accent-text': '#ffffff',
            '--h-background': '#ffffff',
            '--h-btn-default': '#e9edf2',
            '--h-btn-default-text': '#1f2328',
            '--h-3d-text-shadow': 'none',
        },
        bezelColor: '#3a424e',
        cssVars: {
            '--h-text': '#1f2328',
            '--h-muted': '#1f2328',
            '--h-line': '#7b8794',
            '--h-field': 'rgba(255, 255, 255, 0.8)',
            '--h-accent': '#0b63c5',
            '--h-accent-text': '#ffffff',
            '--h-background': 'transparent',
            '--h-btn-default': '#dfe4ec',
            '--h-btn-default-text': '#1f2328',
            '--h-3d-text-shadow': '0 0 2px rgba(255, 255, 255, 0.85)',
        },
    },
    dark: {
        ambientColor: '#26344a',
        ambientIntensity: 0.38,
        fillColor: '#9ec2f5',
        fillIntensity: 0.22,
        fillPosition: [-220, 320, 680],
        sconceMultiplier: 1.15,
        stageBackground: '#141923',
        fallbackBackground: '#161b22',
        fallbackCssVars: {
            '--h-text': '#e6edf3',
            '--h-muted': '#8b949e',
            '--h-line': '#3b4656',
            '--h-field': '#0d1117',
            '--h-accent': '#58a6ff',
            '--h-accent-text': '#0d1117',
            '--h-background': '#1e2530',
            '--h-btn-default': '#2b3442',
            '--h-btn-default-text': '#e6edf3',
            '--h-3d-text-shadow': 'none',
        },
        bezelColor: '#222832',
        cssVars: {
            '--h-text': '#e6edf3',
            '--h-muted': '#c8d4e0',
            '--h-line': '#526175',
            '--h-field': 'rgba(22, 28, 38, 0.74)',
            '--h-accent': '#58a6ff',
            '--h-accent-text': '#0d1117',
            '--h-background': 'transparent',
            '--h-btn-default': '#2b3442',
            '--h-btn-default-text': '#e6edf3',
            '--h-3d-text-shadow': '0 0 2px rgba(0, 0, 0, 0.9)',
        },
    },
};

/** Default separated fluorescent-tube bezel lights mounted in pairs along the top and bottom
 *  edges of `<Stage3d>`. Positioned high in `+Z` (`zOffset: 95`) so light spreads broadly across
 *  the page rather than pooling only at the rim. */
export const DEFAULT_STAGE_LIGHTS: readonly EdgeLightSpec[] = [
    {
        id: 'stage-top-left', edge: 'top', position: 0.25, kind: 'tube', length: 0.3, thickness: 14,
        color: '#ffe3c4', intensity: 2.6, zOffset: 95,
    },
    {
        id: 'stage-top-right', edge: 'top', position: 0.75, kind: 'tube', length: 0.3, thickness: 14,
        color: '#ffecd6', intensity: 2.45, zOffset: 95,
    },
    {
        id: 'stage-bottom-left', edge: 'bottom', position: 0.25, kind: 'tube', length: 0.28, thickness: 14,
        color: '#bfd9ff', intensity: 1.8, zOffset: 95,
    },
    {
        id: 'stage-bottom-right', edge: 'bottom', position: 0.75, kind: 'tube', length: 0.28, thickness: 14,
        color: '#cfe2ff', intensity: 1.8, zOffset: 95,
    },
];

/** Default localized edge lights mounted when a container asks for `lights: 'auto'`. */
export const DEFAULT_CONTAINER_LIGHTS: readonly EdgeLightSpec[] = [
    {
        id: 'auto-top-left', edge: 'top', position: 0.24,
        color: '#ffe4c4', intensity: 0.85, zOffset: 55, distance: 540,
    },
    {
        id: 'auto-top-right', edge: 'top', position: 0.76,
        color: '#d4e7ff', intensity: 0.75, zOffset: 55, distance: 540,
    },
];

interface ProceduralTexturePair {
    normalMap: THREE.DataTexture;
    /** Optional albedo color map (used by patterned materials like `'wood'` and `'marble'`). */
    colorMap: THREE.DataTexture | null;
    /** Number of active materials currently referencing this pair. */
    refs: number;
    /** Set when evicted from the LRU cache so GPU textures dispose once `refs` reaches zero. */
    evicted: boolean;
}

const proceduralTextureCache = new Map<string, ProceduralTexturePair>();
const materialTexturePairs = new WeakMap<THREE.MeshStandardMaterial, ProceduralTexturePair>();
const externalTextureCache = new Map<string, THREE.Texture>();
let textureLoader: THREE.TextureLoader | undefined;

/** Returns a cached, tileable tangent-space `THREE.DataTexture` normal map for `kind`. Pure JS
 *  generation works identically in browsers and jsdom with no external image files. */
export function getProceduralNormalTexture(kind: Exclude<BumpTextureKind, 'none'>,
                                           size = 256, seed = 1337): THREE.DataTexture {
    return getProceduralTexturePair(kind, size, seed).normalMap;
}

/** Returns a cached, tileable sRGB albedo `THREE.DataTexture` for `kind` (full color for `'wood'`
 *  and `'marble'`, subtle grayscale cavity shading for relief textures). */
export function getProceduralColorTexture(kind: Exclude<BumpTextureKind, 'none'>,
                                          size = 256, seed = 1337): THREE.DataTexture | null {
    return getProceduralTexturePair(kind, size, seed).colorMap;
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
    const bumpKind = options.bumpKind ?? 'grain';
    const hasColorMap = !options.normalMapUrl && (bumpKind === 'wood' || bumpKind === 'marble');
    // Patterned textures carry their own mid-light albedo map, so default tint stays neutral white
    // unless the caller passes an explicit color tint.
    const color = options.color ?? (hasColorMap ? '#ffffff' : '#d4d9e0');
    const roughness = options.roughness ?? (bumpKind === 'marble' ? 0.24 : 0.42);
    const metalness = options.metalness ?? 0.08;
    const opacity = options.opacity ?? 1;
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

    const prevPair = materialTexturePairs.get(material);
    const nextPair = !options.normalMapUrl && bumpKind !== 'none'
        ? getProceduralTexturePair(bumpKind, 256, options.seed ?? 1337)
        : undefined;
    if (nextPair !== prevPair) {
        if (nextPair) {
            nextPair.refs++;
            materialTexturePairs.set(material, nextPair);
        } else {
            materialTexturePairs.delete(material);
        }
        if (prevPair) {
            releaseTexturePair(prevPair);
        }
    }

    const nextNormal = options.normalMapUrl
        ? resolveExternalTexture(options.normalMapUrl)
        : (nextPair?.normalMap ?? null);
    if (material.normalMap !== nextNormal) {
        material.normalMap = nextNormal;
        material.needsUpdate = true;
    }
    const nextColorMap = nextPair?.colorMap ?? null;
    if (material.map !== nextColorMap) {
        material.map = nextColorMap;
        material.needsUpdate = true;
    }
    material.normalScale.set(bumpScale, bumpScale);
}

/** Disposes a `THREE.MeshStandardMaterial` created by `createSurfaceMaterial` and releases its
 *  reference on any cached procedural texture pair. */
export function disposeSurfaceMaterial(material: THREE.MeshStandardMaterial): void {
    const prevPair = materialTexturePairs.get(material);
    if (prevPair) {
        materialTexturePairs.delete(material);
        releaseTexturePair(prevPair);
    }
    material.dispose();
}

/** Returns the default tile repeat size in CSS pixels for `kind`. */
export function getDefaultTileSizePx(kind: BumpTextureKind | undefined): number {
    if (kind === 'plaster') {
        return 112;
    }
    if (kind === 'wood') {
        return 288;
    }
    return 192;
}

/** Resolves a container's `lights` option into concrete `EdgeLightSpec`s. */
export function resolveContainerLights(lights: SurfaceMaterialOptions['lights']): readonly EdgeLightSpec[] {
    if (!lights) {
        return [];
    }
    return lights === 'auto' ? DEFAULT_CONTAINER_LIGHTS : lights;
}

const MAX_PROCEDURAL_CACHE_ENTRIES = 64;

function getProceduralTexturePair(kind: Exclude<BumpTextureKind, 'none'>,
                                  size: number, seed: number): ProceduralTexturePair {
    const key = `${kind}:${size}:${seed}`;
    const cached = proceduralTextureCache.get(key);
    if (cached) {
        // Refresh LRU order
        proceduralTextureCache.delete(key);
        proceduralTextureCache.set(key, cached);
        return cached;
    }
    const generated = generateProceduralChannels(kind, size, seed);
    const rgba = buildNormalMapData(generated.heights, size, getNormalStrength(kind));
    const normalMap = createRepeatingDataTexture(rgba, size, false);
    const colorMap = generated.albedo ? createRepeatingDataTexture(generated.albedo, size, true) : null;
    const pair: ProceduralTexturePair = { normalMap, colorMap, refs: 0, evicted: false };
    if (proceduralTextureCache.size >= MAX_PROCEDURAL_CACHE_ENTRIES) {
        const oldestKey = proceduralTextureCache.keys().next().value;
        if (oldestKey !== undefined) {
            const oldest = proceduralTextureCache.get(oldestKey);
            proceduralTextureCache.delete(oldestKey);
            if (oldest) {
                oldest.evicted = true;
                if (oldest.refs <= 0) {
                    disposeTexturePair(oldest);
                }
            }
        }
    }
    proceduralTextureCache.set(key, pair);
    return pair;
}

function releaseTexturePair(pair: ProceduralTexturePair): void {
    pair.refs = Math.max(0, pair.refs - 1);
    if (pair.evicted && pair.refs <= 0) {
        disposeTexturePair(pair);
    }
}

function disposeTexturePair(pair: ProceduralTexturePair): void {
    pair.normalMap.dispose();
    pair.colorMap?.dispose();
}

function createRepeatingDataTexture(rgba: Uint8Array, size: number, isColor: boolean): THREE.DataTexture {
    const texture = new THREE.DataTexture(rgba, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    if (isColor) {
        texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.needsUpdate = true;
    return texture;
}

function resolveExternalTexture(url: string): THREE.Texture {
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

function getNormalStrength(kind: Exclude<BumpTextureKind, 'none'>): number {
    switch (kind) {
        case 'plaster': return 3.2;
        case 'fabric': return 2.8;
        case 'brushed': return 2.4;
        case 'grain': return 2.4;
        case 'leather': return 3.2;
        case 'wood': return 1.8;
        case 'marble': return 1.1;
    }
}

/** Generates a seamlessly tileable `size x size` heightfield and matching RGBA albedo map (full
 *  color for wood/marble, subtle grayscale cavity shading for relief textures so they stay visible
 *  even under bright ambient light). */
function generateProceduralChannels(kind: Exclude<BumpTextureKind, 'none'>, size: number, seed: number): {
    heights: Float32Array;
    albedo: Uint8Array | null;
} {
    const heights = new Float32Array(size * size);
    const albedo = new Uint8Array(size * size * 4);
    if (kind === 'wood') {
        fillWood(heights, albedo, size, seed);
        return { heights, albedo };
    }
    if (kind === 'marble') {
        fillMarble(heights, albedo, size, seed);
        return { heights, albedo };
    }
    if (kind === 'plaster') {
        fillPlaster(heights, size, seed);
        fillCavityAlbedo(heights, albedo, 0.84, 1.0);
    } else if (kind === 'fabric') {
        fillFabric(heights, size, seed);
        fillCavityAlbedo(heights, albedo, 0.82, 1.0);
    } else if (kind === 'brushed') {
        fillBrushed(heights, size, seed);
        fillCavityAlbedo(heights, albedo, 0.80, 1.0);
    } else if (kind === 'grain') {
        fillGrain(heights, size, seed);
        fillCavityAlbedo(heights, albedo, 0.86, 1.0);
    } else {
        fillLeather(heights, size, seed);
        fillCavityAlbedo(heights, albedo, 0.78, 1.0);
    }
    return { heights, albedo };
}

function fillCavityAlbedo(heights: Float32Array, albedo: Uint8Array, minShade: number, maxShade: number): void {
    const span = maxShade - minShade;
    for (let i = 0; i < heights.length; i++) {
        const shade = Math.round((minShade + Math.max(0, Math.min(1, heights[i])) * span) * 255);
        const p = i * 4;
        albedo[p] = shade;
        albedo[p + 1] = shade;
        albedo[p + 2] = shade;
        albedo[p + 3] = 255;
    }
}

function fillPlaster(out: Float32Array, size: number, seed: number): void {
    const octaves = [
        { freq: 8, amp: 0.24, offset: 11 },
        { freq: 16, amp: 0.26, offset: 37 },
        { freq: 32, amp: 0.24, offset: 73 },
        { freq: 64, amp: 0.16, offset: 131 },
        { freq: 128, amp: 0.1, offset: 197 },
    ];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let sum = 0;
            for (const o of octaves) {
                sum += sampleTileableNoise(
                    (x / size) * o.freq, (y / size) * o.freq, o.freq, o.freq, seed + o.offset) * o.amp;
            }
            out[y * size + x] = sum;
        }
    }
}

function fillWood(heights: Float32Array, albedo: Uint8Array, size: number, seed: number): void {
    // Warm natural honey-oak palette: bright enough for crisp dark text in Light Mode while
    // deepening into rich walnut under Dark Mode room lighting.
    const earlyRgb: [number, number, number] = [232, 212, 182];
    const lateRgb: [number, number, number] = [184, 154, 118];
    const deepRgb: [number, number, number] = [158, 128, 94];

    for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
            const u = x / size;
            // Multi-octave domain-warped growth rings stretched along `u` so grain flows into
            // organic cathedral arches and natural swirls without rigid parallel slats.
            const w1 = sampleTileableNoise(u * 2, v * 4, 2, 4, seed + 13);
            const w2 = sampleTileableNoise(u * 4, v * 8, 4, 8, seed + 47);
            const w3 = sampleTileableNoise(u * 8, v * 16, 8, 16, seed + 83);
            const warp = (w1 - 0.5) * 2.25 + (w2 - 0.5) * 0.78 + (w3 - 0.5) * 0.22;
            const ringCoord = (((v * 8 + warp) % 1) + 1) % 1;
            const ringCurve = Math.pow(Math.sin(ringCoord * Math.PI), 0.54);
            const lateEdge = Math.pow(Math.max(0, 1 - ringCurve), 2.5);

            // Fine anisotropic wood fibers + occasional open-grain pores stretched along the grain
            const fiber = sampleTileableNoise(u * 8, v * 64, 8, 64, seed + 79) * 0.62
                + sampleTileableNoise(u * 16, v * 128, 16, 128, seed + 137) * 0.38;
            const pore = sampleTileableNoise(u * 20, v * 96, 20, 96, seed + 211);
            const poreDip = pore < 0.17 ? (0.17 - pore) * 2.4 : 0;
            const boardTone = (sampleTileableNoise(u * 1, v * 3, 1, 3, seed + 307) - 0.5) * 0.18;

            const tone = Math.max(0, Math.min(1, ringCurve * 0.68 + fiber * 0.32 - poreDip * 0.3 + boardTone));
            const idx = y * size + x;
            // Drive normal relief mostly from fine fibers and pores with gentle ring relief so
            // grazing light reveals wood grain rather than corrugated slats.
            heights[idx] = Math.max(0, Math.min(
                1, 0.5 + (fiber - 0.5) * 0.42 + (ringCurve - 0.5) * 0.12 - poreDip * 0.6));

            let r = lateRgb[0] + (earlyRgb[0] - lateRgb[0]) * tone;
            let g = lateRgb[1] + (earlyRgb[1] - lateRgb[1]) * tone;
            let b = lateRgb[2] + (earlyRgb[2] - lateRgb[2]) * tone;
            if (lateEdge > 0.15) {
                const k = (lateEdge - 0.15) * 0.42;
                r += (deepRgb[0] - r) * k;
                g += (deepRgb[1] - g) * k;
                b += (deepRgb[2] - b) * k;
            }

            const p = idx * 4;
            albedo[p] = Math.round(r);
            albedo[p + 1] = Math.round(g);
            albedo[p + 2] = Math.round(b);
            albedo[p + 3] = 255;
        }
    }
}

function fillMarble(heights: Float32Array, albedo: Uint8Array, size: number, seed: number): void {
    // Neutral light Carrara base with cool-slate veins so room lighting drives bright marble vs.
    // dramatic dark polished stone.
    const baseRgb: [number, number, number] = [224, 228, 234];
    const cloudRgb: [number, number, number] = [194, 201, 211];
    const veinRgb: [number, number, number] = [118, 128, 142];
    for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
            const u = x / size;
            const fbm = sampleTileableNoise(u * 4, v * 4, 4, 4, seed + 17) * 0.5
                + sampleTileableNoise(u * 8, v * 8, 8, 8, seed + 53) * 0.28
                + sampleTileableNoise(u * 16, v * 16, 16, 16, seed + 109) * 0.14
                + sampleTileableNoise(u * 32, v * 32, 32, 32, seed + 173) * 0.08;
            const primaryPhase = (u * 2 + v * 1 + fbm * 2.1) * Math.PI;
            const primaryVein = Math.pow(1 - Math.abs(Math.sin(primaryPhase)), 5);
            const secondaryPhase = (u * 3 - v * 2 + fbm * 2.8) * Math.PI;
            const secondaryVein = Math.pow(1 - Math.abs(Math.sin(secondaryPhase)), 7) * 0.55;
            const vein = Math.min(1, primaryVein + secondaryVein);
            const micro = sampleTileableNoise(u * 64, v * 64, 64, 64, seed + 229) * 0.12;

            const idx = y * size + x;
            // Subtle glossy polish with fine mineral seams along veins
            heights[idx] = Math.max(0, Math.min(1, 0.55 + (fbm - 0.5) * 0.22 - vein * 0.38 + micro));

            const rCloud = baseRgb[0] + (cloudRgb[0] - baseRgb[0]) * fbm;
            const gCloud = baseRgb[1] + (cloudRgb[1] - baseRgb[1]) * fbm;
            const bCloud = baseRgb[2] + (cloudRgb[2] - baseRgb[2]) * fbm;
            const p = idx * 4;
            albedo[p] = Math.round(rCloud + (veinRgb[0] - rCloud) * vein);
            albedo[p + 1] = Math.round(gCloud + (veinRgb[1] - gCloud) * vein);
            albedo[p + 2] = Math.round(bCloud + (veinRgb[2] - bCloud) * vein);
            albedo[p + 3] = 255;
        }
    }
}

function fillFabric(out: Float32Array, size: number, seed: number): void {
    const threads = 24;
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
            const fuzz = sampleTileableNoise((x / size) * 48, (y / size) * 48, 48, 48, seed + 5) * 0.14;
            out[y * size + x] = weave * 0.86 + fuzz;
        }
    }
}

function fillBrushed(out: Float32Array, size: number, seed: number): void {
    for (let y = 0; y < size; y++) {
        const rowJitter = hash2d(0, y, seed + 19) * 0.45;
        for (let x = 0; x < size; x++) {
            const longStreak = sampleTileableNoise((x / size) * 4, (y / size) * 64, 4, 64, seed + 3) * 0.45;
            const fineStreak = sampleTileableNoise((x / size) * 8, (y / size) * 128, 8, 128, seed + 97) * 0.2;
            out[y * size + x] = Math.min(1, rowJitter * 0.35 + longStreak + fineStreak);
        }
    }
}

function fillGrain(out: Float32Array, size: number, seed: number): void {
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const coarse = sampleTileableNoise((x / size) * 16, (y / size) * 16, 16, 16, seed + 17) * 0.35;
            const fine = sampleTileableNoise((x / size) * 48, (y / size) * 48, 48, 48, seed + 53) * 0.45;
            const micro = hash2d(x, y, seed + 89) * 0.2;
            out[y * size + x] = coarse + fine + micro;
        }
    }
}

function fillLeather(out: Float32Array, size: number, seed: number): void {
    const cells = 14;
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
            const pebble = Math.min(1, Math.sqrt(Math.max(0, d2 - d1) * 2.2));
            const micro = sampleTileableNoise((x / size) * 48, (y / size) * 48, 48, 48, seed + 41) * 0.12;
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

function sampleTileableNoise(x: number, y: number, periodX: number, periodY: number, seed: number): number {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smoothstep(x - x0);
    const fy = smoothstep(y - y0);
    const x0w = ((x0 % periodX) + periodX) % periodX;
    const x1w = (x0w + 1) % periodX;
    const y0w = ((y0 % periodY) + periodY) % periodY;
    const y1w = (y0w + 1) % periodY;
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
