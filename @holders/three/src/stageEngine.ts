import type { PaneIndex } from '@holders/core/react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

import {
    buildScreenClipPlanes, computeClipEdgeFade, computeClipInset, computeHalfCoveredTilt,
    computeOffAxisFrustum, computeParallaxTarget, dampValue, DEFAULT_MAX_LEAN_ANGLE,
    DEFAULT_PERSPECTIVE, formatPaneClipPath, getPaneCssTransform, getPaneThreeRotation,
    intersectLayoutRects, measureLayoutRectInStage, measureSurfaceRectInStage, type LayoutRect,
} from './geometry.js';
import {
    createSurfaceMaterial, DEFAULT_STAGE_LIGHTS, LIGHTING_PRESETS, resolveContainerLights,
    updateSurfaceMaterial, type EdgeLightSpec, type LightingMode, type SurfaceMaterialOptions,
} from './materials.js';

/** Live configuration of a `StageEngine` instance. */
export interface StageEngineConfig {
    mode: LightingMode;
    perspective: number;
    parallaxStrength: number;
    bezel: boolean;
    bezelThickness: number;
    bezelDepth: number;
    lights: readonly EdgeLightSpec[];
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
}

const LIGHT_DECAY = 0.5;
const LIGHT_DISTANCE_SCALE = Math.sqrt(180);
const BEZEL_Z_CAP = 22;
const DEFAULT_CONTAINER_LIGHT_Z = 22;
const DEFAULT_CONTAINER_LIGHT_INTENSITY = 0.58;
const FOCUSED_PANE_Z_BOOST = 1.5;
const NESTED_SURFACE_Z_STEP = 0.12;
const STAGE_BACKDROP_Z = -56;
const TUBE_TILT_RAD = 0.52;
const MIN_AUTO_LIGHT_WIDTH = 260;
const MIN_AUTO_LIGHT_HEIGHT = 140;

let sharedGlowTexture: THREE.DataTexture | undefined;
let rectAreaUniformsInitialized = false;

/** Resolves partial stage options with `StageEngine`'s defaults in one place. */
export function resolveStageConfig(partial?: Partial<StageEngineConfig>): StageEngineConfig {
    return {
        mode: partial?.mode ?? 'dark',
        perspective: partial?.perspective ?? DEFAULT_PERSPECTIVE,
        parallaxStrength: partial?.parallaxStrength ?? 34,
        bezel: partial?.bezel ?? true,
        bezelThickness: partial?.bezelThickness ?? 10,
        bezelDepth: partial?.bezelDepth ?? 20,
        lights: partial?.lights ?? DEFAULT_STAGE_LIGHTS,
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

    /** Attaches the DOM container and Layer 1 / Layer 3 canvases and starts the animation loop. */
    mount(stageElement: HTMLElement, backCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement): void {
        this.disposed = false;
        this.stageElement = stageElement;
        this.ensureSceneResources();
        this.applyConfig();
        this.backRenderer?.dispose();
        this.frontRenderer?.dispose();
        this.backRenderer = tryCreateRenderer(backCanvas, false);
        this.frontRenderer = tryCreateRenderer(frontCanvas, true);
        this.width = 0;
        this.height = 0;
        this.resize();
        this.syncFrame(0, true);
        this.startLoop();
    }

    /** Detaches canvases, stops the animation loop, and disposes the Three.js renderers and
     *  stage-owned GPU resources (geometries, materials, and stage lamp rigs). Re-mounting the
     *  same engine (e.g. under React StrictMode) lazily rebuilds those resources cleanly. */
    unmount(): void {
        if (this.rafId !== undefined && typeof cancelAnimationFrame !== 'undefined') {
            cancelAnimationFrame(this.rafId);
            this.rafId = undefined;
        }
        this.backRenderer?.dispose();
        this.frontRenderer?.dispose();
        this.backRenderer = undefined;
        this.frontRenderer = undefined;
        this.stageElement = undefined;
        this.disposeSceneResources();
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
                this.disposeLightRigs(record.lightRigs, record.backPivot, record.frontPivot);
                this.backScene.remove(record.backPivot);
                this.frontScene.remove(record.frontPivot);
                record.geometry.dispose();
                record.material.dispose();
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
            record.material.dispose();
        }
        this.surfaces.clear();
        this.panes.clear();
    }

    /** Exposed for unit tests to inspect scene state without needing a GPU context. */
    getDebugState(): {
        stageBackdropDepthWrite: boolean;
        stageBackdropDepthTest: boolean;
        surfaceCount: number;
        surfaceEntries: Array<{
            id: number;
            element: HTMLElement;
            z: number;
            renderOrder: number;
            scrollX: number;
            scrollY: number;
            visible: boolean;
            pivotMatrix: THREE.Matrix4;
        }>;
    } {
        return {
            stageBackdropDepthWrite: this.stageBackdropMat?.depthWrite ?? false,
            stageBackdropDepthTest: this.stageBackdropMat?.depthTest ?? false,
            surfaceCount: this.surfaces.size,
            surfaceEntries: [...this.surfaces.values()].map(s => ({
                id: s.id,
                element: s.element,
                z: s.mesh.position.z,
                renderOrder: s.mesh.renderOrder,
                scrollX: s.scrollX,
                scrollY: s.scrollY,
                visible: s.backPivot.visible,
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
        this.stageBackdropMat?.dispose();
        this.stageBackdropMat = undefined;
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

    private updateCamera(): void {
        const frustum = computeOffAxisFrustum(
            this.width, this.height, this.config.perspective, this.camX, this.camY, 10, 6000);
        this.camera.position.set(this.camX, this.camY, this.config.perspective);
        this.camera.rotation.set(0, 0, 0);
        this.camera.projectionMatrix.makePerspective(
            frustum.left, frustum.right, frustum.top, frustum.bottom, frustum.near, frustum.far);
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
        this.camera.updateMatrixWorld();
    }

    private updateStageBackdrop(): void {
        if (this.stageBackdropMesh?.visible && this.stageBackdropGeo && this.config.stageSurface !== false) {
            const z = this.config.stageSurface.zOffset ?? STAGE_BACKDROP_Z;
            const d = Math.max(1, this.config.perspective);
            const margin = computeRecessedMargin(
                this.width, this.height, z, d, this.config.parallaxStrength);
            const w = this.width + margin.x * 2;
            const h = this.height + margin.y * 2;
            this.stageBackdropMesh.position.set(0, 0, z);
            this.stageBackdropMesh.scale.set(w, h, 1);
            const tile = this.config.stageSurface.tileSizePx ?? 192;
            updatePlaneUvs(this.stageBackdropGeo, this.width, this.height, 0, 0, tile, margin.x, margin.y);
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
        const splitRect = measureLayoutRectInStage(reg.splitElement, stageEl);
        record.splitRect = splitRect;

        // Apply stage-matched perspective directly on SplitPane so intermediate overflow:hidden
        // ancestors cannot break CSS 3D projection.
        if (!styledSplits || !styledSplits.has(reg.splitElement)) {
            styledSplits?.add(reg.splitElement);
            const originX = this.width / 2 + this.camX - splitRect.x;
            const originY = this.height / 2 - this.camY - splitRect.y;
            reg.splitElement.style.perspective = `${this.config.perspective}px`;
            reg.splitElement.style.perspectiveOrigin = `${originX.toFixed(2)}px ${originY.toFixed(2)}px`;
        }

        const boundaryCss = reg.horizontal
            ? splitRect.x + (reg.paneIndex === 1 ? reg.focusedSize : reg.containerSize - reg.focusedSize)
            : splitRect.y + (reg.paneIndex === 1 ? reg.focusedSize : reg.containerSize - reg.focusedSize);
        const boundaryOffsetFromCenter = boundaryCss - (reg.horizontal ? this.width / 2 : this.height / 2);

        const targetAngle = reg.overlapping && reg.isCovered
            ? computeHalfCoveredTilt({
                containerSize: reg.containerSize,
                focusedSize: reg.focusedSize,
                coveredSize: reg.coveredSize,
                coveredPane: reg.paneIndex,
                boundaryOffsetFromCenter,
                perspective: this.config.perspective,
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
                boundaryOffsetFromCenter,
                eyeOffsetCss,
                perspective: this.config.perspective,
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
        const orderedSurfaces = [...this.surfaces.values()]
            .map(record => ({ record, depth: countAncestorSurfaces(record.element, surfaceElements, stageEl) }))
            .sort((a, b) => a.depth - b.depth);

        for (const { record, depth: nestingDepth } of orderedSurfaces) {
            const rect = measureSurfaceRectInStage(record.element, stageEl);
            let clipRect = computeAncestorClipRect(record.element, stageEl, stageRect);
            let hasFocusedOverlap = false;
            let hasCoveredOverlap = false;
            let isInOverlapSplit = false;

            for (const paneId of record.paneChain) {
                const pane = this.panes.get(paneId);
                if (pane && pane.reg.overlapping) {
                    isInOverlapSplit = true;
                    if (pane.reg.isCovered) {
                        hasCoveredOverlap = true;
                        clipRect = intersectLayoutRects(clipRect, getUncoveredPaneClipRect(pane));
                    } else {
                        hasFocusedOverlap = true;
                    }
                }
            }

            // Surfaces outside overlapping SplitPanes can recess behind z = 0 (oversized and
            // self-clipped to `rect` so no edge gaps appear). Overlapping SplitPane surfaces stay
            // flush at z >= 0 and clip only to `clipRect` so tilted corners are never clipped off
            // and leaning never causes a depth/margin discontinuity.
            const rawZ = record.options.zOffset ?? 0;
            const allowRecess = !isInOverlapSplit && rawZ < 0;
            const effectiveClip = allowRecess ? intersectLayoutRects(clipRect, rect) : clipRect;
            const meshVisible = rect.width > 0 && rect.height > 0
                && effectiveClip.width > 0 && effectiveClip.height > 0
                && intersectLayoutRects(clipRect, rect).width > 0
                && intersectLayoutRects(clipRect, rect).height > 0;
            const autoSmall = record.options.lights === 'auto'
                && (rect.width < MIN_AUTO_LIGHT_WIDTH || rect.height < MIN_AUTO_LIGHT_HEIGHT);
            // Fade container lights against the effective ancestor/overlap clip box so containers
            // scrolled out of an ancestor (such as Tabs) turn off smoothly instead of lighting
            // unrelated areas of the stage.
            const edgeFade = autoSmall || record.lightRigs.length === 0 ? 0
                : computeClipEdgeFade(rect, clipRect, 140);
            const lightsActive = edgeFade > 0.005;

            record.mesh.visible = meshVisible;
            record.backPivot.visible = meshVisible || lightsActive;
            record.frontPivot.visible = meshVisible && lightsActive;
            if (!record.backPivot.visible) {
                continue;
            }

            buildScreenClipPlanes(
                effectiveClip, this.width, this.height, this.camX, this.camY,
                this.config.perspective, record.clipPlanes);

            const focusedBoost = hasFocusedOverlap && !hasCoveredOverlap ? FOCUSED_PANE_Z_BOOST : 0;
            const baseZ = allowRecess ? rawZ : Math.max(0, rawZ);
            const ancestorZ = findNearestAncestorZ(record.element, computedZ, stageEl);
            const desiredZ = baseZ + focusedBoost + nestingDepth * NESTED_SURFACE_Z_STEP;
            const zOffset = ancestorZ !== undefined
                ? Math.max(desiredZ, ancestorZ + NESTED_SURFACE_Z_STEP)
                : desiredZ;
            computedZ.set(record.element, zOffset);

            this.composePaneTransform(record.paneChain, this.tempComposed);
            record.backPivot.matrix.copy(this.tempComposed);
            record.backPivot.matrixWorldNeedsUpdate = true;
            record.frontPivot.matrix.copy(this.tempComposed);
            record.frontPivot.matrixWorldNeedsUpdate = true;

            const margin = allowRecess && zOffset < 0
                ? computeRecessedMargin(this.width, this.height, zOffset,
                                        Math.max(1, this.config.perspective), this.config.parallaxStrength)
                : { x: 0, y: 0 };
            const cx = rect.x + rect.width / 2 - this.width / 2;
            const cy = this.height / 2 - (rect.y + rect.height / 2);
            record.mesh.position.set(cx, cy, zOffset);
            record.mesh.scale.set(rect.width + margin.x * 2, rect.height + margin.y * 2, 1);
            record.mesh.renderOrder = (focusedBoost > 0 ? 500 : 100) + nestingDepth * 10;

            const containerLightScale = lightScale * edgeFade;
            const maxDistance = Math.max(200, Math.max(rect.width, rect.height) * 1.15);
            for (const rig of record.lightRigs) {
                positionLightRig(
                    rig, rect, this.width, this.height, containerLightScale, false,
                    Math.max(0, zOffset), maxDistance);
            }

            const tile = record.options.tileSizePx ?? 192;
            const sx = record.options.scrollSync ? record.scrollX : 0;
            const sy = record.options.scrollSync ? record.scrollY : 0;
            updatePlaneUvs(record.geometry, rect.width, rect.height, sx, sy, tile, margin.x, margin.y);
        }
    }

    /** Composes `T(hinge) * R(rotX, rotY) * T(-hinge)` for every active pane in `paneChain` from
     *  outermost to innermost, so nested SplitPanes and surfaces share exact 3D hierarchy math. */
    private composePaneTransform(paneChain: readonly number[], out: THREE.Matrix4): void {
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
    const zLight = baseZ + (rig.spec.zOffset ?? (isStageBezel ? 36 : DEFAULT_CONTAINER_LIGHT_Z));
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

function findNearestAncestorZ(element: HTMLElement, computedZ: ReadonlyMap<HTMLElement, number>,
                              stageEl: HTMLElement): number | undefined {
    let cur = element.parentElement;
    while (cur && cur !== stageEl) {
        const z = computedZ.get(cur);
        if (z !== undefined) {
            return z;
        }
        cur = cur.parentElement;
    }
    return undefined;
}

function computeAncestorClipRect(element: HTMLElement, stageEl: HTMLElement,
                                 stageRect: LayoutRect): LayoutRect {
    let clip = stageRect;
    let cur = element.parentElement;
    while (cur && cur !== stageEl) {
        if (typeof getComputedStyle === 'function') {
            const style = getComputedStyle(cur);
            const clipsX = isClippingOverflow(style.overflowX || style.overflow);
            const clipsY = isClippingOverflow(style.overflowY || style.overflow);
            if (clipsX || clipsY) {
                const r = measureLayoutRectInStage(cur, stageEl);
                const ancestorClip: LayoutRect = {
                    x: clipsX ? r.x : clip.x,
                    y: clipsY ? r.y : clip.y,
                    width: clipsX ? r.width : clip.width,
                    height: clipsY ? r.height : clip.height,
                };
                clip = intersectLayoutRects(clip, ancestorClip);
            }
        }
        cur = cur.parentElement;
    }
    return clip;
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
