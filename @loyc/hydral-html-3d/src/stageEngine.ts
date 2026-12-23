import type { PaneIndex } from '@loyc/hydral/react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

import {
    buildScreenClipPlanes, buildVanishingShearMatrix, computeClipEdgeFade, computeClipInset,
    computeHalfCoveredTilt, computeOffAxisFrustum, computePaneVanishingPoint, computeParallaxTarget,
    computePerspectiveFromFov, computeRecessedParallaxOffset, dampValue, DEFAULT_FOV_DEG,
    DEFAULT_MAX_LEAN_ANGLE, DEFAULT_PERSPECTIVE, DEFAULT_POSITION_SKEW, formatPaneClipPath,
    getPaneCssTransform, getPaneThreeRotation, intersectLayoutRects, measureLayoutRectInStage,
    measureSurfaceRectInStage, type LayoutRect,
} from './geometry.js';
import {
    createSurfaceMaterial, DEFAULT_STAGE_LIGHTS, disposeSurfaceMaterial, getDefaultTileSizePx,
    LIGHTING_PRESETS, resolveContainerLights, updateSurfaceMaterial, type EdgeLightSpec,
    type LightingMode, type SurfaceMaterialOptions,
} from './materials.js';

/** Live configuration of a `StageEngine` instance. */
export interface StageEngineConfig {
    mode: LightingMode;
    /** Vertical field of view in degrees (overrides `perspective` when set; default 40°). */
    fov?: number;
    /** Explicit camera distance / CSS `perspective` in pixels (used when `fov` is undefined). */
    perspective: number;
    /** How strongly a SplitPane's perspective vanishing point shifts toward the stage center (`0`
     *  = widget-centered, location-independent; `1` = full page-position skew; default `0.45`). */
    positionSkew: number;
    parallaxStrength: number;
    bezel: boolean;
    bezelThickness: number;
    bezelDepth: number;
    lights: readonly EdgeLightSpec[];
    /** Whether to render visible 3D lamp housings on Layer 3 while keeping all lights active (default true). */
    showLightFixtures: boolean;
    lightIntensityScale: number;
    stageSurface: SurfaceMaterialOptions | false;
    maxLeanAngle: number;
}

/** Configuration of a SplitPane pane tracked by `StageEngine` for 3D lean + `clip-path` occlusion. */
export interface PaneRegistration {
    paneElement: HTMLElement;
    splitElement: HTMLElement;
    horizontal: boolean;
    paneIndex: PaneIndex;
    overlapping: boolean;
    isCovered: boolean;
    containerSize: number;
    focusedSize: number;
    coveredSize: number;
    maxLeanAngle?: number;
}

/** Handle returned when registering a 3D backdrop surface on `StageEngine`. */
export interface SurfaceHandle {
    updateOptions(options: SurfaceMaterialOptions): void;
    setScroll(scrollX: number, scrollY: number): void;
    setPaneChain(paneChain: readonly number[]): void;
    dispose(): void;
}

/** Handle returned when registering a SplitPane pane on `StageEngine`. */
export interface PaneHandle {
    readonly id: number;
    update(reg: PaneRegistration): void;
    dispose(): void;
}

interface LightRig {
    spec: EdgeLightSpec;
    light: THREE.PointLight | THREE.RectAreaLight;
    fixture: THREE.Group | undefined;
    glowMaterial: THREE.MeshBasicMaterial | undefined;
}

interface PaneRecord {
    id: number;
    reg: PaneRegistration;
    initialized: boolean;
    currentAngle: number;
    hingeX: number;
    hingeY: number;
    rotX: number;
    rotY: number;
    vanishX: number;
    vanishY: number;
    splitRect: LayoutRect;
}

interface SurfaceRecord {
    id: number;
    element: HTMLElement;
    options: SurfaceMaterialOptions;
    paneChain: readonly number[];
    scrollX: number;
    scrollY: number;
    backPivot: THREE.Group;
    frontPivot: THREE.Group;
    geometry: THREE.PlaneGeometry;
    material: THREE.MeshStandardMaterial;
    mesh: THREE.Mesh;
    clipPlanes: [THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane];
    lightRigs: LightRig[];
    lightsKey: string;
    recessTarget?: HTMLElement;
    baseTransform: string;
    lastHtmlTransform: string;
}

const LIGHT_DECAY = 0.5;
const LIGHT_DISTANCE_SCALE = Math.sqrt(180);
const BEZEL_Z_CAP = 22;
const DEFAULT_CONTAINER_LIGHT_Z = 55;
const DEFAULT_CONTAINER_LIGHT_INTENSITY = 0.85;
const FOCUSED_PANE_Z_BOOST = 1.5;
/** Overlap distance over which focused surfaces gain, or covered surfaces lose, the Z boost. */
const FOCUSED_BOOST_RAMP_PX = 24;
const NESTED_SURFACE_Z_STEP = 0.12;
const STAGE_BACKDROP_Z = -56;
const STAGE_SCROLL_PARALLAX = 0.6;
const TUBE_TILT_RAD = 0.36;
const MIN_AUTO_LIGHT_WIDTH = 260;
const MIN_AUTO_LIGHT_HEIGHT = 140;

let sharedGlowTexture: THREE.DataTexture | undefined;
let rectAreaUniformsInitialized = false;

/** Resolves partial stage options with `StageEngine`'s defaults in one place. */
export function resolveStageConfig(partial?: Partial<StageEngineConfig>): StageEngineConfig {
    const hasExplicitPerspective = partial?.perspective !== undefined && partial.fov === undefined;
    return {
        mode: partial?.mode ?? 'dark',
        fov: hasExplicitPerspective ? undefined : (partial?.fov ?? DEFAULT_FOV_DEG),
        perspective: partial?.perspective ?? DEFAULT_PERSPECTIVE,
        positionSkew: partial?.positionSkew ?? DEFAULT_POSITION_SKEW,
        parallaxStrength: partial?.parallaxStrength ?? 60,
        bezel: partial?.bezel ?? true,
        bezelThickness: partial?.bezelThickness ?? 10,
        bezelDepth: partial?.bezelDepth ?? 20,
        lights: partial?.lights ?? DEFAULT_STAGE_LIGHTS,
        showLightFixtures: partial?.showLightFixtures ?? true,
        lightIntensityScale: partial?.lightIntensityScale ?? 1,
        stageSurface: partial?.stageSurface !== undefined
            ? partial.stageSurface
            : { bumpKind: 'grain', bumpScale: 0.45, roughness: 0.52, metalness: 0.06, zOffset: STAGE_BACKDROP_Z },
        maxLeanAngle: partial?.maxLeanAngle ?? DEFAULT_MAX_LEAN_ANGLE,
    };
}

/** Owns the back (lit bump-mapped backdrops) and front (bezel + visible sconces) WebGL scenes and
 *  keeps them locked to the middle HTML/CSS 3D layer in a single `requestAnimationFrame` loop. */
export class StageEngine {
    private config: StageEngineConfig;
    private stageElement: HTMLElement | undefined;
    private scrollElement: HTMLElement | undefined;
    private backCanvas: HTMLCanvasElement | undefined;
    private frontCanvas: HTMLCanvasElement | undefined;
    private onContextLostBound: ((e: Event) => void) | undefined;
    private backRenderer: THREE.WebGLRenderer | undefined;
    private frontRenderer: THREE.WebGLRenderer | undefined;
    private readonly backScene = new THREE.Scene();
    private readonly frontScene = new THREE.Scene();
    private readonly camera = new THREE.PerspectiveCamera();

    private readonly ambientLight = new THREE.AmbientLight('#ffffff', 1);
    private readonly fillLight = new THREE.DirectionalLight('#ffffff', 0.8);
    private readonly frontAmbient = new THREE.AmbientLight('#ffffff', 1.4);
    private readonly frontKeyLight = new THREE.DirectionalLight('#ffffff', 1.1);

    private stageBackdropGeo: THREE.PlaneGeometry | undefined;
    private stageBackdropMat: THREE.MeshStandardMaterial | undefined;
    private stageBackdropMesh: THREE.Mesh | undefined;
    private readonly bezelGroup = new THREE.Group();
    private bezelMat: THREE.MeshStandardMaterial | undefined;
    private bezelBars: THREE.Mesh[] = [];
    private sceneResourcesReady = false;

    private stageLightRigs: LightRig[] = [];
    private stageLightsKey = '';
    private readonly panes = new Map<number, PaneRecord>();
    private readonly surfaces = new Map<number, SurfaceRecord>();
    private nextId = 1;

    private width = 1;
    private height = 1;
    private targetCamX = 0;
    private targetCamY = 0;
    private camX = 0;
    private camY = 0;
    private rafId: number | undefined;
    private lastTime = 0;
    private disposed = false;

    private readonly tempComposed = new THREE.Matrix4();
    private readonly tempPaneMat = new THREE.Matrix4();
    private readonly tempRotMat = new THREE.Matrix4();
    private readonly tempShearMat = new THREE.Matrix4();
    private readonly tempEuler = new THREE.Euler();

    constructor(initial?: Partial<StageEngineConfig>) {
        initRectAreaUniformsOnce();
        this.config = resolveStageConfig(initial);
        this.backScene.add(this.ambientLight);
        this.fillLight.position.set(0, 260, 900);
        this.backScene.add(this.fillLight);
        this.frontScene.add(this.frontAmbient);
        this.frontKeyLight.position.set(160, 320, 700);
        this.frontScene.add(this.frontKeyLight);
        this.frontScene.add(this.bezelGroup);
        this.ensureSceneResources();
        this.applyConfig();
    }

    /** Attaches the DOM container and Layer 1 / Layer 3 canvases and starts the animation loop.
     *  When `onWebGlUnavailable` is passed and WebGL cannot be initialized (including environments
     *  without `WebGLRenderingContext`), unmounts cleanly, invokes `onWebGlUnavailable()`, and
     *  returns `false` so `<Stage3d>` can switch to flat fallback mode. */
    mount(stageElement: HTMLElement, backCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement,
          scrollElement?: HTMLElement, onWebGlUnavailable?: () => void): boolean {
        this.disposed = false;
        this.stageElement = stageElement;
        this.scrollElement = scrollElement;
        this.backCanvas = backCanvas;
        this.frontCanvas = frontCanvas;
        this.ensureSceneResources();
        this.applyConfig();
        this.detachContextListeners();
        this.backRenderer?.dispose();
        this.frontRenderer?.dispose();
        this.backRenderer = tryCreateRenderer(backCanvas, false);
        this.frontRenderer = tryCreateRenderer(frontCanvas, true);
        if (onWebGlUnavailable && (!this.backRenderer || !this.frontRenderer)) {
            this.unmount();
            onWebGlUnavailable();
            return false;
        }
        if (onWebGlUnavailable) {
            this.onContextLostBound = (e: Event) => {
                e.preventDefault();
                onWebGlUnavailable();
            };
            backCanvas.addEventListener('webglcontextlost', this.onContextLostBound);
            frontCanvas.addEventListener('webglcontextlost', this.onContextLostBound);
        }
        this.width = 0;
        this.height = 0;
        this.resize();
        this.syncFrame(0, true);
        this.startLoop();
        return true;
    }

    /** Detaches canvases, stops the animation loop, and disposes the Three.js renderers and
     *  stage-owned GPU resources (geometries, materials, and stage lamp rigs). Re-mounting the
     *  same engine (e.g. under React StrictMode) lazily rebuilds those resources cleanly. */
    unmount(): void {
        if (this.rafId !== undefined && typeof cancelAnimationFrame !== 'undefined') {
            cancelAnimationFrame(this.rafId);
            this.rafId = undefined;
        }
        this.detachContextListeners();
        for (const renderer of [this.backRenderer, this.frontRenderer]) {
            if (renderer) {
                renderer.dispose();
                releaseContextIfRemoved(renderer);
            }
        }
        this.backRenderer = undefined;
        this.frontRenderer = undefined;
        this.backCanvas = undefined;
        this.frontCanvas = undefined;
        this.stageElement = undefined;
        this.scrollElement = undefined;
        for (const pane of this.panes.values()) {
            clearPaneStyles(pane.reg.paneElement);
            pane.reg.splitElement.style.perspective = '';
            pane.reg.splitElement.style.perspectiveOrigin = '';
        }
        for (const surface of this.surfaces.values()) {
            clearRecessTransform(surface);
        }
        this.disposeSceneResources();
    }

    private detachContextListeners(): void {
        if (this.onContextLostBound) {
            this.backCanvas?.removeEventListener('webglcontextlost', this.onContextLostBound);
            this.frontCanvas?.removeEventListener('webglcontextlost', this.onContextLostBound);
            this.onContextLostBound = undefined;
        }
    }

    /** Updates stage-level configuration (lighting mode, parallax, bezel, stage lights). */
    setConfig(partial: Partial<StageEngineConfig>): void {
        this.config = { ...this.config, ...partial };
        if (this.sceneResourcesReady) {
            this.applyConfig();
        }
    }

    /** Feeds normalized pointer coordinates (`-1..1` across the stage, CSS Y-down) for parallax. */
    setPointer(normX: number, normY: number): void {
        const target = computeParallaxTarget(normX, normY, this.config.parallaxStrength);
        this.targetCamX = target.x;
        this.targetCamY = target.y;
    }

    /** Returns the parallax camera smoothly to center (e.g. when the pointer leaves the stage). */
    resetPointer(): void {
        this.targetCamX = 0;
        this.targetCamY = 0;
    }

    /** Re-reads the stage viewport size and resizes both WebGL renderers. */
    resize(): void {
        const el = this.stageElement;
        if (el) {
            const nextW = Math.max(1, el.clientWidth || el.offsetWidth || 1);
            const nextH = Math.max(1, el.clientHeight || el.offsetHeight || 1);
            if (nextW !== this.width || nextH !== this.height) {
                this.width = nextW;
                this.height = nextH;
                const dpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
                resizeRenderer(this.backRenderer, nextW, nextH, dpr);
                resizeRenderer(this.frontRenderer, nextW, nextH, dpr);
                this.layoutBezel();
            }
        }
    }

    /** Registers a SplitPane pane for animated 3D leaning and live `clip-path` occlusion. */
    registerPane(reg: PaneRegistration): PaneHandle {
        const id = this.nextId++;
        const record: PaneRecord = {
            id,
            reg,
            initialized: false,
            currentAngle: 0,
            hingeX: 0,
            hingeY: 0,
            rotX: 0,
            rotY: 0,
            vanishX: 0,
            vanishY: 0,
            splitRect: { x: 0, y: 0, width: 0, height: 0 },
        };
        this.panes.set(id, record);
        this.syncSinglePane(record, 0, true);
        return {
            id,
            update: next => {
                const firstMeasurement = !record.initialized && next.containerSize > 0;
                record.reg = next;
                this.syncSinglePane(record, 0, firstMeasurement);
            },
            dispose: () => {
                this.panes.delete(id);
                clearPaneStyles(record.reg.paneElement);
                const splitEl = record.reg.splitElement;
                let stillUsed = false;
                for (const other of this.panes.values()) {
                    if (other.reg.splitElement === splitEl) {
                        stillUsed = true;
                        break;
                    }
                }
                if (!stillUsed) {
                    splitEl.style.perspective = '';
                    splitEl.style.perspectiveOrigin = '';
                }
            },
        };
    }

    /** Registers an HTML element to receive a pixel-locked WebGL bump-mapped backdrop (and
     *  optional mounted edge lights) in Layer 1 / Layer 3. */
    registerSurface(element: HTMLElement, options: SurfaceMaterialOptions,
                    paneChain: readonly number[] = []): SurfaceHandle {
        const id = this.nextId++;
        const geometry = new THREE.PlaneGeometry(1, 1);
        const clipPlanes: [THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane] = [
            new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane(),
        ];
        const material = createSurfaceMaterial(options);
        material.clippingPlanes = clipPlanes;
        const mesh = new THREE.Mesh(geometry, material);
        const backPivot = new THREE.Group();
        const frontPivot = new THREE.Group();
        backPivot.matrixAutoUpdate = false;
        frontPivot.matrixAutoUpdate = false;
        backPivot.add(mesh);
        this.backScene.add(backPivot);
        this.frontScene.add(frontPivot);

        const record: SurfaceRecord = {
            id,
            element,
            options,
            paneChain,
            scrollX: element.scrollLeft || 0,
            scrollY: element.scrollTop || 0,
            backPivot,
            frontPivot,
            geometry,
            material,
            mesh,
            clipPlanes,
            lightRigs: [],
            lightsKey: '',
            baseTransform: '',
            lastHtmlTransform: '',
        };
        this.syncSurfaceLights(record);
        this.surfaces.set(id, record);
        return {
            updateOptions: next => {
                record.options = next;
                updateSurfaceMaterial(record.material, next);
                this.syncSurfaceLights(record);
            },
            setScroll: (sx, sy) => {
                record.scrollX = sx;
                record.scrollY = sy;
            },
            setPaneChain: nextChain => {
                record.paneChain = nextChain;
            },
            dispose: () => {
                this.surfaces.delete(id);
                clearRecessTransform(record);
                this.disposeLightRigs(record.lightRigs, record.backPivot, record.frontPivot);
                this.backScene.remove(record.backPivot);
                this.frontScene.remove(record.frontPivot);
                record.geometry.dispose();
                disposeSurfaceMaterial(record.material);
            },
        };
    }

    /** Synchronizes camera, panes, surfaces, and renders one frame immediately (useful for tests
     *  or snapping after layout changes). Pass `snap = true` to jump straight to target angles. */
    syncFrame(dt: number, snap = false): void {
        if (this.disposed) {
            return;
        }
        this.resize();
        if (snap) {
            this.camX = this.targetCamX;
            this.camY = this.targetCamY;
        } else {
            this.camX = dampValue(this.camX, this.targetCamX, 10, dt);
            this.camY = dampValue(this.camY, this.targetCamY, 10, dt);
        }
        this.updateCamera();
        this.updateStageBackdrop();
        this.updateStageLights();
        this.updatePanes(dt, snap);
        this.updateSurfaces();

        if (this.backRenderer) {
            this.backRenderer.render(this.backScene, this.camera);
        }
        if (this.frontRenderer) {
            this.frontRenderer.render(this.frontScene, this.camera);
        }
    }

    /** Stops the animation loop and releases all Three.js GPU resources, including any remaining
     *  registered surfaces and panes. */
    dispose(): void {
        this.disposed = true;
        this.unmount();
        for (const record of [...this.surfaces.values()]) {
            this.disposeLightRigs(record.lightRigs, record.backPivot, record.frontPivot);
            this.backScene.remove(record.backPivot);
            this.frontScene.remove(record.frontPivot);
            record.geometry.dispose();
            disposeSurfaceMaterial(record.material);
        }
        this.surfaces.clear();
        this.panes.clear();
    }

    /** Exposed for unit tests to inspect scene state without needing a GPU context. */
    getDebugState(): {
        stageBackdropDepthWrite: boolean;
        stageBackdropDepthTest: boolean;
        stageBackdropUvTop: number;
        stageFixturesVisible: boolean;
        surfaceCount: number;
        surfaceEntries: Array<{
            id: number;
            element: HTMLElement;
            z: number;
            renderOrder: number;
            scrollX: number;
            scrollY: number;
            visible: boolean;
            frontVisible: boolean;
            lightIntensity: number;
            htmlTransform: string;
            pivotMatrix: THREE.Matrix4;
        }>;
    } {
        const uv = this.stageBackdropGeo?.attributes.uv as THREE.BufferAttribute | undefined;
        return {
            stageBackdropDepthWrite: this.stageBackdropMat?.depthWrite ?? false,
            stageBackdropDepthTest: this.stageBackdropMat?.depthTest ?? false,
            stageBackdropUvTop: uv ? uv.getY(0) : 0,
            stageFixturesVisible: this.stageLightRigs.some(r => Boolean(r.fixture?.visible)),
            surfaceCount: this.surfaces.size,
            surfaceEntries: [...this.surfaces.values()].map(s => ({
                id: s.id,
                element: s.element,
                z: s.mesh.position.z,
                renderOrder: s.mesh.renderOrder,
                scrollX: s.scrollX,
                scrollY: s.scrollY,
                visible: s.backPivot.visible,
                frontVisible: s.frontPivot.visible,
                lightIntensity: s.lightRigs[0]?.light.intensity ?? 0,
                htmlTransform: s.recessTarget?.style.transform ?? '',
                pivotMatrix: s.backPivot.matrix.clone(),
            })),
        };
    }

    private ensureSceneResources(): void {
        if (this.sceneResourcesReady) {
            return;
        }
        this.stageBackdropGeo = new THREE.PlaneGeometry(1, 1);
        this.stageBackdropMat = createSurfaceMaterial({
            bumpKind: 'grain', bumpScale: 0.45, roughness: 0.55,
        });
        // Never write or test depth so leaning panes swinging into -Z are never hidden behind the
        // stage wall.
        this.stageBackdropMat.depthWrite = false;
        this.stageBackdropMat.depthTest = false;
        this.stageBackdropMesh = new THREE.Mesh(this.stageBackdropGeo, this.stageBackdropMat);
        this.stageBackdropMesh.position.set(0, 0, STAGE_BACKDROP_Z);
        this.stageBackdropMesh.renderOrder = -1000;
        this.backScene.add(this.stageBackdropMesh);

        this.bezelMat = new THREE.MeshStandardMaterial({
            color: '#2b323d', roughness: 0.36, metalness: 0.65,
        });
        this.bezelBars = [];
        for (let i = 0; i < 4; i++) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.bezelMat);
            this.bezelBars.push(bar);
            this.bezelGroup.add(bar);
        }
        this.sceneResourcesReady = true;
    }

    private disposeSceneResources(): void {
        if (!this.sceneResourcesReady) {
            return;
        }
        this.disposeLightRigs(this.stageLightRigs, this.backScene, this.frontScene);
        this.stageLightRigs = [];
        this.stageLightsKey = '';
        if (this.stageBackdropMesh) {
            this.backScene.remove(this.stageBackdropMesh);
            this.stageBackdropMesh = undefined;
        }
        this.stageBackdropGeo?.dispose();
        this.stageBackdropGeo = undefined;
        if (this.stageBackdropMat) {
            disposeSurfaceMaterial(this.stageBackdropMat);
            this.stageBackdropMat = undefined;
        }
        for (const bar of this.bezelBars) {
            this.bezelGroup.remove(bar);
            bar.geometry.dispose();
        }
        this.bezelBars = [];
        this.bezelMat?.dispose();
        this.bezelMat = undefined;
        this.sceneResourcesReady = false;
    }

    private startLoop(): void {
        if (typeof requestAnimationFrame === 'undefined' || this.rafId !== undefined) {
            return;
        }
        this.lastTime = performance.now();
        const tick = (now: number) => {
            if (this.disposed || !this.stageElement) {
                return;
            }
            const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
            this.lastTime = now;
            this.syncFrame(dt, false);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }

    private applyConfig(): void {
        const preset = LIGHTING_PRESETS[this.config.mode];
        this.backScene.background = new THREE.Color(preset.stageBackground);
        this.ambientLight.color.set(preset.ambientColor);
        this.ambientLight.intensity = preset.ambientIntensity;
        this.fillLight.color.set(preset.fillColor);
        this.fillLight.intensity = preset.fillIntensity;
        this.fillLight.position.set(
            preset.fillPosition[0], preset.fillPosition[1], preset.fillPosition[2]);
        this.bezelMat?.color.set(preset.bezelColor);
        this.bezelGroup.visible = this.config.bezel;

        if (this.stageBackdropMesh && this.stageBackdropMat) {
            if (this.config.stageSurface === false) {
                this.stageBackdropMesh.visible = false;
            } else {
                this.stageBackdropMesh.visible = true;
                updateSurfaceMaterial(this.stageBackdropMat, this.config.stageSurface);
                this.stageBackdropMat.depthWrite = false;
                this.stageBackdropMat.depthTest = false;
            }
        }

        const key = JSON.stringify(this.config.lights);
        if (key !== this.stageLightsKey) {
            this.stageLightsKey = key;
            this.disposeLightRigs(this.stageLightRigs, this.backScene, this.frontScene);
            this.stageLightRigs = this.config.lights.map(spec =>
                createLightRig(spec, this.backScene, this.frontScene));
        }
        this.layoutBezel();
        this.updateStageLights();
    }

    private getEffectivePerspective(): number {
        return this.config.fov !== undefined
            ? computePerspectiveFromFov(this.height, this.config.fov)
            : this.config.perspective;
    }

    private updateCamera(): void {
        const d = this.getEffectivePerspective();
        const frustum = computeOffAxisFrustum(
            this.width, this.height, d, this.camX, this.camY, 10, Math.max(6000, d * 4));
        this.camera.position.set(this.camX, this.camY, d);
        this.camera.rotation.set(0, 0, 0);
        this.camera.projectionMatrix.makePerspective(
            frustum.left, frustum.right, frustum.top, frustum.bottom, frustum.near, frustum.far);
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
        this.camera.updateMatrixWorld();
    }

    private updateStageBackdrop(): void {
        if (this.stageBackdropMesh?.visible && this.stageBackdropGeo && this.config.stageSurface !== false) {
            const z = this.config.stageSurface.zOffset ?? STAGE_BACKDROP_Z;
            const d = Math.max(1, this.getEffectivePerspective());
            const margin = computeRecessedMargin(
                this.width, this.height, z, d, this.config.parallaxStrength);
            const w = this.width + margin.x * 2;
            const h = this.height + margin.y * 2;
            this.stageBackdropMesh.position.set(0, 0, z);
            this.stageBackdropMesh.scale.set(w, h, 1);
            const tile = this.config.stageSurface.tileSizePx ?? getDefaultTileSizePx(this.config.stageSurface.bumpKind);
            const scrollX = (this.scrollElement?.scrollLeft ?? 0) * STAGE_SCROLL_PARALLAX;
            const scrollY = (this.scrollElement?.scrollTop ?? 0) * STAGE_SCROLL_PARALLAX;
            updatePlaneUvs(
                this.stageBackdropGeo, this.width, this.height, scrollX, scrollY, tile, margin.x, margin.y);
        }
    }

    private layoutBezel(): void {
        if (this.bezelBars.length < 4) {
            return;
        }
        const w = this.width;
        const h = this.height;
        const t = this.config.bezelThickness;
        const d = this.config.bezelDepth;
        const z = d / 2;
        this.bezelBars[0].scale.set(w, t, d);
        this.bezelBars[0].position.set(0, h / 2 - t / 2, z);
        this.bezelBars[1].scale.set(w, t, d);
        this.bezelBars[1].position.set(0, -h / 2 + t / 2, z);
        this.bezelBars[2].scale.set(t, h - 2 * t, d);
        this.bezelBars[2].position.set(-w / 2 + t / 2, 0, z);
        this.bezelBars[3].scale.set(t, h - 2 * t, d);
        this.bezelBars[3].position.set(w / 2 - t / 2, 0, z);
    }

    private updateStageLights(): void {
        const preset = LIGHTING_PRESETS[this.config.mode];
        const scale = preset.sconceMultiplier * this.config.lightIntensityScale;
        const stageRect: LayoutRect = { x: 0, y: 0, width: this.width, height: this.height };
        for (const rig of this.stageLightRigs) {
            positionLightRig(rig, stageRect, this.width, this.height, scale, true);
            if (rig.fixture) {
                rig.fixture.visible = this.config.showLightFixtures;
            }
        }
    }

    private updatePanes(dt: number, snap: boolean): void {
        const styledSplits = new Set<HTMLElement>();
        for (const record of this.panes.values()) {
            this.syncSinglePane(record, dt, snap, styledSplits);
        }
    }

    private syncSinglePane(record: PaneRecord, dt: number, snap: boolean,
                           styledSplits?: Set<HTMLElement>): void {
        const stageEl = this.stageElement;
        if (!stageEl) {
            return;
        }
        const { reg } = record;
        const d = this.getEffectivePerspective();
        const splitRect = measureLayoutRectInStage(reg.splitElement, stageEl);
        record.splitRect = splitRect;

        const restVanish = computePaneVanishingPoint(
            splitRect, this.width, this.height, 0, 0, this.config.positionSkew);
        const liveVanish = computePaneVanishingPoint(
            splitRect, this.width, this.height, this.camX, this.camY, this.config.positionSkew);
        record.vanishX = liveVanish.x;
        record.vanishY = liveVanish.y;

        // Apply perspective directly on SplitPane so intermediate overflow:hidden ancestors cannot
        // break CSS 3D projection, blended by positionSkew between local and stage center.
        if (!styledSplits || !styledSplits.has(reg.splitElement)) {
            styledSplits?.add(reg.splitElement);
            const originX = liveVanish.x - splitRect.x;
            const originY = liveVanish.y - splitRect.y;
            reg.splitElement.style.perspective = `${Math.round(d)}px`;
            reg.splitElement.style.perspectiveOrigin = `${originX.toFixed(2)}px ${originY.toFixed(2)}px`;
        }

        const boundaryCss = reg.horizontal
            ? splitRect.x + (reg.paneIndex === 1 ? reg.focusedSize : reg.containerSize - reg.focusedSize)
            : splitRect.y + (reg.paneIndex === 1 ? reg.focusedSize : reg.containerSize - reg.focusedSize);
        const boundaryOffsetFromVanish = boundaryCss - (reg.horizontal ? restVanish.x : restVanish.y);

        const targetAngle = reg.overlapping && reg.isCovered
            ? computeHalfCoveredTilt({
                containerSize: reg.containerSize,
                focusedSize: reg.focusedSize,
                coveredSize: reg.coveredSize,
                coveredPane: reg.paneIndex,
                boundaryOffsetFromCenter: boundaryOffsetFromVanish,
                perspective: d,
                maxLeanAngle: reg.maxLeanAngle ?? this.config.maxLeanAngle,
            })
            : 0;

        if (snap || dt <= 0) {
            if (snap) {
                record.currentAngle = targetAngle;
            }
        } else {
            record.currentAngle = dampValue(record.currentAngle, targetAngle, 12, dt);
            if (Math.abs(record.currentAngle - targetAngle) < 0.0004) {
                record.currentAngle = targetAngle;
            }
        }
        if (reg.containerSize > 0) {
            record.initialized = true;
        }

        const cssTransform = getPaneCssTransform(reg.horizontal, reg.paneIndex, record.currentAngle);
        reg.paneElement.style.transformOrigin = cssTransform.transformOrigin;
        reg.paneElement.style.transform = cssTransform.transform;
        if (reg.overlapping && reg.isCovered) {
            const eyeOffsetCss = reg.horizontal ? this.camX : -this.camY;
            const inset = computeClipInset({
                containerSize: reg.containerSize,
                focusedSize: reg.focusedSize,
                coveredSize: reg.coveredSize,
                coveredPane: reg.paneIndex,
                angleRad: record.currentAngle,
                boundaryOffsetFromCenter: boundaryOffsetFromVanish,
                eyeOffsetCss,
                perspective: d,
            });
            reg.paneElement.style.clipPath = formatPaneClipPath(reg.horizontal, reg.paneIndex, inset) ?? '';
        } else {
            reg.paneElement.style.clipPath = '';
        }

        const paneRect = measureLayoutRectInStage(reg.paneElement, stageEl);
        if (reg.horizontal) {
            const hingeCssX = reg.paneIndex === 1 ? paneRect.x + paneRect.width : paneRect.x;
            record.hingeX = hingeCssX - this.width / 2;
            record.hingeY = this.height / 2 - (paneRect.y + paneRect.height / 2);
        } else {
            const hingeCssY = reg.paneIndex === 1 ? paneRect.y + paneRect.height : paneRect.y;
            record.hingeX = paneRect.x + paneRect.width / 2 - this.width / 2;
            record.hingeY = this.height / 2 - hingeCssY;
        }
        const threeRot = getPaneThreeRotation(reg.horizontal, reg.paneIndex, record.currentAngle);
        record.rotX = threeRot.x;
        record.rotY = threeRot.y;
    }

    private updateSurfaces(): void {
        const stageEl = this.stageElement;
        if (!stageEl) {
            return;
        }
        const preset = LIGHTING_PRESETS[this.config.mode];
        const lightScale = preset.sconceMultiplier * this.config.lightIntensityScale;
        const stageRect: LayoutRect = { x: 0, y: 0, width: this.width, height: this.height };
        const surfaceElements = new Set<HTMLElement>();
        for (const s of this.surfaces.values()) {
            surfaceElements.add(s.element);
        }

        const computedZ = new Map<HTMLElement, number>();
        const appliedHtmlOffset = new Map<HTMLElement, { x: number; y: number }>();
        const d = this.getEffectivePerspective();
        const orderedSurfaces = [...this.surfaces.values()]
            .map(record => ({ record, depth: countAncestorSurfaces(record.element, surfaceElements, stageEl) }))
            .sort((a, b) => a.depth - b.depth);

        for (const { record, depth: nestingDepth } of orderedSurfaces) {
            // If an element has no offsetParent inside stageEl (e.g. position: fixed), temporarily
            // restore its base transform while measuring so getBoundingClientRect() never double-
            // counts the previous frame's parallax offset.
            const needsCleanMeasure = Boolean(
                record.recessTarget && record.lastHtmlTransform
                && !hasOffsetParentInsideStage(record.element, stageEl));
            if (needsCleanMeasure && record.recessTarget) {
                record.recessTarget.style.transform = record.baseTransform;
            }
            const rect = measureSurfaceRectInStage(record.element, stageEl);
            if (needsCleanMeasure && record.recessTarget) {
                record.recessTarget.style.transform = record.lastHtmlTransform;
            }
            const clips = computeAncestorClipRects(
                record.element, stageEl, this.scrollElement, stageRect, appliedHtmlOffset);
            let clipRect = clips.clipRect;
            let innerClipRect = clips.innerClipRect;
            let isInOverlapCapableSplit = false;
            let focusedOverlapPx = 0;
            let coveredOverlapPx = 0;

            for (const paneId of record.paneChain) {
                const pane = this.panes.get(paneId);
                if (pane) {
                    isInOverlapCapableSplit = true;
                    if (pane.reg.overlapping) {
                        const overlapPx = Math.max(
                            0, pane.reg.focusedSize + pane.reg.coveredSize - pane.reg.containerSize);
                        if (pane.reg.isCovered) {
                            coveredOverlapPx = Math.max(coveredOverlapPx, overlapPx);
                            const uncovered = getUncoveredPaneClipRect(pane);
                            clipRect = intersectLayoutRects(clipRect, uncovered);
                            innerClipRect = innerClipRect
                                ? intersectLayoutRects(innerClipRect, uncovered)
                                : uncovered;
                        } else {
                            focusedOverlapPx = Math.max(focusedOverlapPx, overlapPx);
                        }
                    }
                }
            }

            // Surfaces outside overlap-capable SplitPanes can recess behind z = 0 (oversized and
            // self-clipped to `rect` so no edge gaps appear). Surfaces inside an overlap-capable
            // SplitPane stay flush at z >= 0 whether the panes currently overlap or fit side by
            // side, so crossing the overlap boundary never causes a depth/zoom discontinuity.
            const rawZ = record.options.zOffset ?? 0;
            const allowRecess = !isInOverlapCapableSplit && rawZ < 0;
            // A covered inner pane suppresses an outer focused boost gradually as overlap grows.
            const focusedBoost = FOCUSED_PANE_Z_BOOST
                * Math.min(1, focusedOverlapPx / FOCUSED_BOOST_RAMP_PX)
                * (1 - Math.min(1, coveredOverlapPx / FOCUSED_BOOST_RAMP_PX));
            const baseZ = allowRecess ? rawZ : Math.max(0, rawZ);
            const ancestorZ = findNearestAncestorValue(record.element, computedZ, stageEl);
            const desiredZ = baseZ + focusedBoost + nestingDepth * NESTED_SURFACE_Z_STEP;
            const zOffset = ancestorZ !== undefined
                ? Math.max(desiredZ, ancestorZ + NESTED_SURFACE_Z_STEP)
                : desiredZ;
            computedZ.set(record.element, zOffset);

            // Apply matching off-axis HTML parallax to recessed containers (on Scroller's inner
            // `.h-content` so borders/adornments stay at z = 0, or on the element itself for
            // GroupBox/Surface3d/single-sided panes), subtracting any ancestor's applied shift.
            // Flat / `recessHtml: false` children inside a recessed ancestor counter-shift back to
            // `(0, 0)` so their HTML stays locked to their unshifted WebGL backdrop; overlapping
            // SplitPanes keep ownership of `paneElement.style.transform` and offset their rect.
            const shouldRecessHtml = allowRecess && zOffset < 0 && record.options.recessHtml !== false;
            const desiredShift = shouldRecessHtml
                ? computeRecessedParallaxOffset(zOffset, this.camX, this.camY, d)
                : { x: 0, y: 0 };
            const parentElementShift = findNearestAncestorValue(record.element, appliedHtmlOffset, stageEl)
                ?? { x: 0, y: 0 };
            const candidateTarget = !isInOverlapCapableSplit ? resolveRecessTarget(record.element) : undefined;
            let effectiveElementShift = parentElementShift;
            if (candidateTarget) {
                const parentShift = findNearestAncestorValue(candidateTarget, appliedHtmlOffset, stageEl)
                    ?? { x: 0, y: 0 };
                // When targeting `.h-content` inside a nested Scroller, the outer `.h-viewport`
                // still inherits `parentElementShift`, so keep `desiredShift` aligned with it.
                const targetDesired = shouldRecessHtml
                    ? desiredShift
                    : (candidateTarget === record.element ? { x: 0, y: 0 } : parentShift);
                const localDx = targetDesired.x - parentShift.x;
                const localDy = targetDesired.y - parentShift.y;
                const hasLocalShift = Math.abs(localDx) >= 0.01 || Math.abs(localDy) >= 0.01;
                if (hasLocalShift || shouldRecessHtml) {
                    if (record.recessTarget && record.recessTarget !== candidateTarget) {
                        clearRecessTransform(record);
                    }
                    // Detect any user/React inline transform changes while preserving baseTransform.
                    if (record.recessTarget !== candidateTarget
                        || candidateTarget.style.transform !== record.lastHtmlTransform) {
                        record.baseTransform = candidateTarget.style.transform;
                    }
                    const translatePart = hasLocalShift
                        ? `translate3d(${localDx.toFixed(2)}px, ${localDy.toFixed(2)}px, 0px)`
                        : '';
                    const nextTransform = translatePart && record.baseTransform
                        ? `${translatePart} ${record.baseTransform}`
                        : (translatePart || record.baseTransform);
                    if (record.recessTarget !== candidateTarget || record.lastHtmlTransform !== nextTransform) {
                        candidateTarget.style.transform = nextTransform;
                        record.recessTarget = candidateTarget;
                        record.lastHtmlTransform = candidateTarget.style.transform;
                    }
                    appliedHtmlOffset.set(candidateTarget, targetDesired);
                    if (candidateTarget === record.element) {
                        effectiveElementShift = targetDesired;
                    }
                } else {
                    clearRecessTransform(record);
                }
            } else {
                clearRecessTransform(record);
            }

            // For containers whose own box moved (via own parallax or inherited ancestor shift),
            // align the WebGL rect/clip box so HTML borders and WebGL backdrops stay pixel-locked.
            const meshRect: LayoutRect = isInOverlapCapableSplit || (candidateTarget !== record.element
                && (Math.abs(effectiveElementShift.x) >= 0.01 || Math.abs(effectiveElementShift.y) >= 0.01))
                ? {
                    x: rect.x + effectiveElementShift.x,
                    y: rect.y + effectiveElementShift.y,
                    width: rect.width,
                    height: rect.height,
                }
                : rect;
            const selfClipBox: LayoutRect = {
                x: rect.x + effectiveElementShift.x,
                y: rect.y + effectiveElementShift.y,
                width: rect.width,
                height: rect.height,
            };
            const effectiveClip = allowRecess ? intersectLayoutRects(clipRect, selfClipBox) : clipRect;
            const meshVisible = meshRect.width > 0 && meshRect.height > 0
                && effectiveClip.width > 0 && effectiveClip.height > 0
                && intersectLayoutRects(clipRect, selfClipBox).width > 0
                && intersectLayoutRects(clipRect, selfClipBox).height > 0;
            const autoSmall = record.options.lights === 'auto'
                && (rect.width < MIN_AUTO_LIGHT_WIDTH || rect.height < MIN_AUTO_LIGHT_HEIGHT);
            const maxDistance = Math.max(200, Math.max(rect.width, rect.height) * 1.15);
            // Fade container lights against inner clipping ancestors (like Tabs or covered
            // SplitPanes) so hidden containers never light unrelated areas. Against the stage
            // viewport itself, keep lights active across their physical attenuation reach so
            // scrolling into a container on a small window brightens smoothly instead of popping.
            let edgeFade = 0;
            if (!autoSmall && record.lightRigs.length > 0) {
                const innerFade = innerClipRect ? computeClipEdgeFade(selfClipBox, innerClipRect, 140) : 1;
                let reach = 0;
                for (const rig of record.lightRigs) {
                    const dist = rig.spec.kind === 'tube' ? maxDistance : (rig.spec.distance ?? 480);
                    reach = Math.max(reach, Math.min(dist, maxDistance));
                }
                const stageReachRect: LayoutRect = {
                    x: stageRect.x - reach,
                    y: stageRect.y - reach,
                    width: stageRect.width + reach * 2,
                    height: stageRect.height + reach * 2,
                };
                edgeFade = innerFade * computeClipEdgeFade(selfClipBox, stageReachRect, 140);
            }
            const lightsActive = edgeFade > 0.005;

            record.mesh.visible = meshVisible;
            // Keep backPivot visible whenever lights are attached so Three.js never recompiles
            // shaders on scroll when NUM_POINT_LIGHTS would otherwise change. Keep frontPivot
            // gated by meshVisible so offscreen 3D lamp housings cannot project back across clip
            // edges while PointLights still provide smooth offscreen illumination.
            record.backPivot.visible = meshVisible || record.lightRigs.length > 0;
            record.frontPivot.visible = this.config.showLightFixtures && meshVisible && lightsActive;
            if (!meshVisible && !lightsActive) {
                for (const rig of record.lightRigs) {
                    rig.light.intensity = 0;
                    if (rig.glowMaterial) {
                        rig.glowMaterial.opacity = 0;
                    }
                }
                continue;
            }

            buildScreenClipPlanes(
                effectiveClip, this.width, this.height, this.camX, this.camY,
                d, record.clipPlanes);

            this.composePaneTransform(record.paneChain, d, this.tempComposed);
            record.backPivot.matrix.copy(this.tempComposed);
            record.backPivot.matrixWorldNeedsUpdate = true;
            record.frontPivot.matrix.copy(this.tempComposed);
            record.frontPivot.matrixWorldNeedsUpdate = true;

            const margin = allowRecess && zOffset < 0
                ? computeRecessedMargin(this.width, this.height, zOffset,
                                        Math.max(1, d), this.config.parallaxStrength)
                : { x: 0, y: 0 };
            const cx = meshRect.x + meshRect.width / 2 - this.width / 2;
            const cy = this.height / 2 - (meshRect.y + meshRect.height / 2);
            record.mesh.position.set(cx, cy, zOffset);
            record.mesh.scale.set(meshRect.width + margin.x * 2, meshRect.height + margin.y * 2, 1);
            record.mesh.renderOrder = (focusedBoost > 0 ? 500 : 100) + nestingDepth * 10;

            const containerLightScale = lightScale * edgeFade;
            for (const rig of record.lightRigs) {
                positionLightRig(
                    rig, meshRect, this.width, this.height, containerLightScale, false,
                    Math.max(0, zOffset), maxDistance);
            }

            const tile = record.options.tileSizePx ?? getDefaultTileSizePx(record.options.bumpKind);
            const sx = record.options.scrollSync ? record.scrollX : 0;
            const sy = record.options.scrollSync ? record.scrollY : 0;
            updatePlaneUvs(record.geometry, rect.width, rect.height, sx, sy, tile, margin.x, margin.y);
        }
    }

    /** Composes `S_i * T(hinge_i) * R(rotX_i, rotY_i) * T(-hinge_i)` per leaning pane from
     *  outermost to innermost so each nesting level keeps its own vanishing-point shear with zero
     *  discontinuity as an inner pane begins tilting. */
    private composePaneTransform(paneChain: readonly number[], perspective: number, out: THREE.Matrix4): void {
        out.identity();
        for (const paneId of paneChain) {
            const pane = this.panes.get(paneId);
            if (pane && Math.abs(pane.currentAngle) > 1e-4) {
                this.tempEuler.set(pane.rotX, pane.rotY, 0, 'XYZ');
                this.tempRotMat.makeRotationFromEuler(this.tempEuler);
                this.tempPaneMat.makeTranslation(pane.hingeX, pane.hingeY, 0);
                this.tempPaneMat.multiply(this.tempRotMat);
                this.tempRotMat.makeTranslation(-pane.hingeX, -pane.hingeY, 0);
                this.tempPaneMat.multiply(this.tempRotMat);
                buildVanishingShearMatrix(
                    pane.vanishX, pane.vanishY,
                    this.width, this.height, this.camX, this.camY, perspective, this.tempShearMat);
                this.tempPaneMat.premultiply(this.tempShearMat);
                out.multiply(this.tempPaneMat);
            }
        }
    }

    private syncSurfaceLights(record: SurfaceRecord): void {
        const specs = resolveContainerLights(record.options.lights);
        const key = JSON.stringify(specs);
        if (key !== record.lightsKey) {
            record.lightsKey = key;
            this.disposeLightRigs(record.lightRigs, record.backPivot, record.frontPivot);
            record.lightRigs = specs.map(spec =>
                createLightRig(spec, record.backPivot, record.frontPivot, record.clipPlanes));
        }
    }

    private disposeLightRigs(rigs: LightRig[], backParent: THREE.Object3D, frontParent: THREE.Object3D): void {
        for (const rig of rigs) {
            backParent.remove(rig.light);
            if (rig.fixture) {
                frontParent.remove(rig.fixture);
                disposeGroup(rig.fixture);
            }
        }
    }
}

function tryCreateRenderer(canvas: HTMLCanvasElement, alpha: boolean): THREE.WebGLRenderer | undefined {
    if (typeof WebGLRenderingContext === 'undefined') {
        return undefined;
    }
    try {
        const renderer = new THREE.WebGLRenderer({
            canvas, alpha, antialias: true, powerPreference: 'high-performance',
        });
        renderer.localClippingEnabled = true;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        if (alpha) {
            renderer.setClearColor(0x000000, 0);
        }
        return renderer;
    } catch {
        return undefined;
    }
}

/** Frees a disposed renderer's WebGL context if its canvas leaves the page now. Browsers allow about
 *  16 contexts and take the oldest one away when a page makes another; without this, a removed
 *  canvas counts until its garbage collection. A canvas that stays must keep its context, since the
 *  engine may mount on it again (React StrictMode) and it can't get another. */
export function releaseContextIfRemoved(renderer: Pick<THREE.WebGLRenderer, 'domElement' | 'forceContextLoss'>) {
    // React removes the canvas right after it calls the cleanup functions of effects
    queueMicrotask(() => {
        if (!renderer.domElement.isConnected)
            renderer.forceContextLoss();
    });
}

function resizeRenderer(renderer: THREE.WebGLRenderer | undefined, width: number, height: number,
                        dpr: number): void {
    if (renderer) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
    }
}

function initRectAreaUniformsOnce(): void {
    if (!rectAreaUniformsInitialized) {
        rectAreaUniformsInitialized = true;
        RectAreaLightUniformsLib.init();
    }
}

function createLightRig(spec: EdgeLightSpec, backParent: THREE.Object3D, frontParent: THREE.Object3D,
                        clipPlanes?: THREE.Plane[]): LightRig {
    const color = spec.color ?? '#ffe1bd';
    let light: THREE.PointLight | THREE.RectAreaLight;
    if (spec.kind === 'tube') {
        light = new THREE.RectAreaLight(color, spec.intensity ?? 1.6, 200, spec.thickness ?? 12);
    } else {
        light = new THREE.PointLight(
            color,
            (spec.intensity ?? DEFAULT_CONTAINER_LIGHT_INTENSITY) * LIGHT_DISTANCE_SCALE,
            spec.distance ?? 480,
            LIGHT_DECAY,
        );
    }
    backParent.add(light);

    let fixture: THREE.Group | undefined;
    let glowMaterial: THREE.MeshBasicMaterial | undefined;
    if (spec.visible !== false) {
        const built = buildLampFixture(spec, color, clipPlanes);
        fixture = built.group;
        glowMaterial = built.glowMaterial;
        frontParent.add(fixture);
    }
    return { spec, light, fixture, glowMaterial };
}

/** Builds a compact 3D metallic sconce housing (or elongated tube bar for `kind: 'tube'`) plus
 *  glowing diffuser strip and soft additive halo. */
function buildLampFixture(spec: EdgeLightSpec, color: string, clipPlanes?: THREE.Plane[]): {
    group: THREE.Group;
    glowMaterial: THREE.MeshBasicMaterial;
} {
    const group = new THREE.Group();
    const isHorizontalEdge = spec.edge === 'top' || spec.edge === 'bottom';
    const isTube = spec.kind === 'tube';
    // Unit-length (1) for tubes so positionLightRig scales smoothly with container width/height.
    const length = isTube ? 1 : 42;
    const thickness = 7;
    const depth = isTube ? 10 : 11;

    const clipOpt = clipPlanes ? { clippingPlanes: clipPlanes } : undefined;
    const housingMat = new THREE.MeshStandardMaterial({
        color: '#262d38', roughness: 0.32, metalness: 0.78, ...clipOpt,
    });
    const housingGeo = new THREE.BoxGeometry(
        isHorizontalEdge ? length : thickness,
        isHorizontalEdge ? thickness : length,
        depth,
    );
    group.add(new THREE.Mesh(housingGeo, housingMat));

    const diffuserMat = new THREE.MeshBasicMaterial({ color, ...clipOpt });
    const diffuserLength = isTube ? 0.96 : length - 8;
    const diffuserGeo = new THREE.BoxGeometry(
        isHorizontalEdge ? diffuserLength : 3,
        isHorizontalEdge ? 3 : diffuserLength,
        3.5,
    );
    const diffuser = new THREE.Mesh(diffuserGeo, diffuserMat);
    const inward = spec.edge === 'top' ? -1 : spec.edge === 'bottom' ? 1 : spec.edge === 'left' ? 1 : -1;
    if (isHorizontalEdge) {
        diffuser.position.set(0, inward * (thickness / 2 - 1), -depth / 4);
    } else {
        diffuser.position.set(inward * (thickness / 2 - 1), 0, -depth / 4);
    }
    group.add(diffuser);

    const glowMaterial = new THREE.MeshBasicMaterial({
        color,
        map: getGlowTexture(),
        transparent: true,
        opacity: isTube ? 0.28 : 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        ...clipOpt,
    });
    const glowSpan = isTube ? 1.08 : 96;
    const glowReach = isTube ? 46 : 48;
    const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(isHorizontalEdge ? glowSpan : glowReach,
                                isHorizontalEdge ? glowReach : glowSpan),
        glowMaterial,
    );
    glow.position.set(isHorizontalEdge ? 0 : inward * 12, isHorizontalEdge ? inward * 12 : 0, -depth / 2);
    group.add(glow);

    return { group, glowMaterial };
}

/** Positions a stage or container light rig in un-rotated stage 3D coordinates. Any leaning pane
 *  rotation is applied uniformly by the parent pivot group so flat and leaning depths never jump. */
function positionLightRig(rig: LightRig, rect: LayoutRect, stageW: number, stageH: number,
                          intensityScale: number, isStageBezel: boolean, baseZ = 0,
                          maxPointDistance?: number): void {
    const pos = computeEdgePoint(rig.spec, rect, isStageBezel ? 7 : 5);
    const x3d = pos.x - stageW / 2;
    const y3d = stageH / 2 - pos.y;
    const zLight = baseZ + (rig.spec.zOffset ?? (isStageBezel ? 95 : DEFAULT_CONTAINER_LIGHT_Z));
    const isHorizontalEdge = rig.spec.edge === 'top' || rig.spec.edge === 'bottom';
    const edgeSpan = isHorizontalEdge ? rect.width : rect.height;

    rig.light.position.set(x3d, y3d, zLight);
    if (rig.light instanceof THREE.RectAreaLight) {
        const tubeSpan = Math.max(40, edgeSpan * (rig.spec.length ?? 0.66));
        const stripThick = rig.spec.thickness ?? 12;
        rig.light.width = isHorizontalEdge ? tubeSpan : stripThick;
        rig.light.height = isHorizontalEdge ? stripThick : tubeSpan;
        rig.light.intensity = (rig.spec.intensity ?? 1.6) * intensityScale;
        if (rig.spec.edge === 'top') {
            rig.light.rotation.set(-TUBE_TILT_RAD, 0, 0);
        } else if (rig.spec.edge === 'bottom') {
            rig.light.rotation.set(TUBE_TILT_RAD, 0, 0);
        } else if (rig.spec.edge === 'left') {
            rig.light.rotation.set(0, -TUBE_TILT_RAD, 0);
        } else {
            rig.light.rotation.set(0, TUBE_TILT_RAD, 0);
        }
        if (rig.fixture) {
            rig.fixture.position.set(x3d, y3d, Math.min(zLight, baseZ + BEZEL_Z_CAP));
            rig.fixture.scale.set(isHorizontalEdge ? tubeSpan : 1, isHorizontalEdge ? 1 : tubeSpan, 1);
        }
    } else {
        const baseIntensity = rig.spec.intensity ?? (isStageBezel ? 1.5 : DEFAULT_CONTAINER_LIGHT_INTENSITY);
        rig.light.intensity = baseIntensity * LIGHT_DISTANCE_SCALE * intensityScale;
        const specDist = rig.spec.distance ?? 480;
        rig.light.distance = maxPointDistance !== undefined ? Math.min(specDist, maxPointDistance) : specDist;
        if (rig.fixture) {
            rig.fixture.position.set(x3d, y3d, Math.min(zLight, baseZ + BEZEL_Z_CAP));
        }
    }
    if (rig.glowMaterial) {
        rig.glowMaterial.opacity = Math.min(0.45, 0.22 * intensityScale);
    }
}

function computeRecessedMargin(stageW: number, stageH: number, zOffset: number,
                               perspective: number, parallaxStrength: number): { x: number; y: number } {
    const depth = Math.max(0, -zOffset);
    if (depth <= 0) {
        return { x: 0, y: 0 };
    }
    const padX = Math.ceil(((stageW / 2 + parallaxStrength + 12) * depth) / perspective) + 6;
    const padY = Math.ceil(((stageH / 2 + parallaxStrength + 12) * depth) / perspective) + 6;
    return { x: padX, y: padY };
}

function computeEdgePoint(spec: EdgeLightSpec, rect: LayoutRect, inset: number): { x: number; y: number } {
    const t = Math.max(0.05, Math.min(0.95, spec.position));
    switch (spec.edge) {
        case 'top': return { x: rect.x + rect.width * t, y: rect.y + inset };
        case 'bottom': return { x: rect.x + rect.width * t, y: rect.y + rect.height - inset };
        case 'left': return { x: rect.x + inset, y: rect.y + rect.height * t };
        case 'right': return { x: rect.x + rect.width - inset, y: rect.y + rect.height * t };
    }
}

function countAncestorSurfaces(element: HTMLElement, surfaceElements: ReadonlySet<HTMLElement>,
                               stageEl: HTMLElement): number {
    let depth = 0;
    let cur = element.parentElement;
    while (cur && cur !== stageEl) {
        if (surfaceElements.has(cur)) {
            depth++;
        }
        cur = cur.parentElement;
    }
    return depth;
}

function findNearestAncestorValue<T>(element: HTMLElement, values: ReadonlyMap<HTMLElement, T>,
                                     stageEl: HTMLElement): T | undefined {
    let cur = element.parentElement;
    while (cur && cur !== stageEl) {
        const value = values.get(cur);
        if (value !== undefined) {
            return value;
        }
        cur = cur.parentElement;
    }
    return undefined;
}

/** Chooses the DOM element that receives recessed parallax translation: Scroller's inner
 *  `.h-content` wrapper so its border and adornments remain anchored at `z = 0`, or the registered
 *  container element itself for GroupBox, Surface3d, and non-overlapping panes. */
function resolveRecessTarget(element: HTMLElement): HTMLElement {
    if (element.classList.contains('h-viewport')) {
        const first = element.firstElementChild;
        if (first instanceof HTMLElement && first.classList.contains('h-content')) {
            return first;
        }
    }
    return element;
}

function clearRecessTransform(record: SurfaceRecord): void {
    if (record.recessTarget) {
        if (record.recessTarget.style.transform === record.lastHtmlTransform) {
            record.recessTarget.style.transform = record.baseTransform;
        }
        record.recessTarget = undefined;
        record.baseTransform = '';
        record.lastHtmlTransform = '';
    }
}

function hasOffsetParentInsideStage(element: HTMLElement, stageEl: HTMLElement): boolean {
    let node: HTMLElement | null = element;
    while (node && node !== stageEl) {
        const parent: Element | null = node.offsetParent;
        if (!(parent instanceof HTMLElement)) {
            return false;
        }
        if (parent === stageEl) {
            return true;
        }
        node = parent;
    }
    return node === stageEl;
}

/** Computes both the full clip rect (`stageRect` intersected with every clipping ancestor) and
 *  the optional inner clip rect (only clipping ancestors strictly inside the stage scroll layer,
 *  such as `Tabs` or nested containers), keeping unclipped axes unbounded in `innerClipRect` so
 *  single-axis inner overflow never imports viewport bounds on the orthogonal axis. */
function computeAncestorClipRects(element: HTMLElement, stageEl: HTMLElement,
                                  scrollEl: HTMLElement | undefined,
                                  stageRect: LayoutRect,
                                  appliedHtmlOffset?: ReadonlyMap<HTMLElement, { x: number; y: number }>): {
    clipRect: LayoutRect;
    innerClipRect: LayoutRect | undefined;
} {
    const UNBOUNDED = 1e6;
    let clipRect = stageRect;
    let innerClipRect: LayoutRect | undefined;
    let cur = element.parentElement;
    while (cur && cur !== stageEl) {
        if (typeof getComputedStyle === 'function') {
            const style = getComputedStyle(cur);
            const clipsX = isClippingOverflow(style.overflowX || style.overflow);
            const clipsY = isClippingOverflow(style.overflowY || style.overflow);
            if (clipsX || clipsY) {
                const raw = measureLayoutRectInStage(cur, stageEl);
                const shift = appliedHtmlOffset?.get(cur);
                const r: LayoutRect = shift
                    ? { x: raw.x + shift.x, y: raw.y + shift.y, width: raw.width, height: raw.height }
                    : raw;
                const ancestorClip: LayoutRect = {
                    x: clipsX ? r.x : clipRect.x,
                    y: clipsY ? r.y : clipRect.y,
                    width: clipsX ? r.width : clipRect.width,
                    height: clipsY ? r.height : clipRect.height,
                };
                clipRect = intersectLayoutRects(clipRect, ancestorClip);
                if (cur !== scrollEl) {
                    const innerAxisClip: LayoutRect = {
                        x: clipsX ? r.x : -UNBOUNDED,
                        y: clipsY ? r.y : -UNBOUNDED,
                        width: clipsX ? r.width : UNBOUNDED * 2,
                        height: clipsY ? r.height : UNBOUNDED * 2,
                    };
                    innerClipRect = innerClipRect
                        ? intersectLayoutRects(innerClipRect, innerAxisClip)
                        : innerAxisClip;
                }
            }
        }
        cur = cur.parentElement;
    }
    return { clipRect, innerClipRect };
}

function isClippingOverflow(value: string): boolean {
    return value === 'hidden' || value === 'auto' || value === 'scroll' || value === 'clip';
}

function getUncoveredPaneClipRect(pane: PaneRecord): LayoutRect {
    const { reg, splitRect } = pane;
    const gap = Math.max(0, reg.containerSize - reg.focusedSize);
    if (reg.horizontal) {
        return reg.paneIndex === 1
            ? { x: splitRect.x + reg.focusedSize, y: splitRect.y, width: gap, height: splitRect.height }
            : { x: splitRect.x, y: splitRect.y, width: gap, height: splitRect.height };
    }
    return reg.paneIndex === 1
        ? { x: splitRect.x, y: splitRect.y + reg.focusedSize, width: splitRect.width, height: gap }
        : { x: splitRect.x, y: splitRect.y, width: splitRect.width, height: gap };
}

function updatePlaneUvs(geometry: THREE.PlaneGeometry, width: number, height: number,
                        scrollX: number, scrollY: number, tileSize: number,
                        marginX = 0, marginY = 0): void {
    const tile = Math.max(8, tileSize);
    const u0 = (scrollX - marginX) / tile;
    const u1 = (scrollX + width + marginX) / tile;
    const vTop = -(scrollY - marginY) / tile;
    const vBottom = -(scrollY + height + marginY) / tile;
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    uv.setXY(0, u0, vTop);
    uv.setXY(1, u1, vTop);
    uv.setXY(2, u0, vBottom);
    uv.setXY(3, u1, vBottom);
    uv.needsUpdate = true;
}

function getGlowTexture(): THREE.DataTexture {
    if (!sharedGlowTexture) {
        const size = 64;
        const data = new Uint8Array(size * size * 4);
        const half = (size - 1) / 2;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dist = Math.hypot((x - half) / half, (y - half) / half);
                const alpha = Math.pow(Math.max(0, 1 - dist), 2.2);
                const i = (y * size + x) * 4;
                data[i] = 255;
                data[i + 1] = 255;
                data[i + 2] = 255;
                data[i + 3] = Math.round(alpha * 255);
            }
        }
        sharedGlowTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
        sharedGlowTexture.needsUpdate = true;
    }
    return sharedGlowTexture;
}

function clearPaneStyles(el: HTMLElement): void {
    el.style.transform = '';
    el.style.transformOrigin = '';
    el.style.clipPath = '';
}

function disposeGroup(group: THREE.Group): void {
    group.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
                for (const mat of obj.material) {
                    mat.dispose();
                }
            } else {
                obj.material.dispose();
            }
        }
    });
}
