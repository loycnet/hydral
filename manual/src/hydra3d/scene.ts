import {
    BackSide, Color, DirectionalLight, DoubleSide, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial,
    MeshDepthMaterial,
    PCFSoftShadowMap, PerspectiveCamera, PMREMGenerator, PointLight, RGBADepthPacking, Scene, SphereGeometry,
    type Texture, Vector3, type WebGLRenderTarget, WebGLRenderer,
} from 'three';

import { bakeTextures } from './bakeTextures';
import { compileShaders } from './compileShaders';
import { type Beast, type BeastInput, makeBeast } from './beast';
import { makeGround } from './ground';
import { frameCamera } from './layout';
import { makeAtmosphere } from './materials';
import { makePost } from './post';
import { readMesh } from './readMesh';
import { decorate } from './decorations';
import { makeAsh, makeFire, makeMist, makeSnow } from './particles';
import { makeSky } from './sky';
import type { HydraFraming, HydraScene, HydraSceneState } from './types';

/** What the harness in dev/ needs besides the page's API. */
export interface SceneOptions {
    /** Shows this moment only, in seconds. */
    fixedTime?: number;
    /** An index of `qualities` to start at, instead of the best one. */
    startQuality?: number;
    /** Runs each frame's work, to measure it. */
    measure?(render: () => void): void;
    /** Changes the camera after it has been aimed. */
    adjustCamera?(camera: PerspectiveCamera, input: BeastInput, beast: Beast): void;
}

/** Builds the scene that index.ts exposes through mountHydraScene. */
export async function createHydraScene(container: HTMLElement, initialState: HydraSceneState,
    initialFraming: HydraFraming, onLost?: () => void,
    { fixedTime, startQuality = 0, measure, adjustCamera }: SceneOptions = {}): Promise<HydraScene> {
    const canvas = document.createElement('canvas');
    const disposables: { dispose(): void }[] = [];
    const listeners = new AbortController(), { signal } = listeners;
    let isDisposed = false, frame = 0;
    try {
        Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%',
            display: 'block' });
        canvas.setAttribute('aria-hidden', 'true');
        const context = canvas.getContext('webgl2', { alpha: true, antialias: false,
            powerPreference: 'high-performance' });
        if (context)
            keep({ dispose: () => context.getExtension('WEBGL_lose_context')?.loseContext() });
        if (!context || !context.getExtension('EXT_color_buffer_float'))
            throw new Error("This browser can't render the hydra");
        const renderer = keep(new WebGLRenderer({ canvas, context, alpha: true, antialias: false,
            premultipliedAlpha: true }));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = PCFSoftShadowMap;
        renderer.setClearColor(0, 0);

        let isReady = false;
        canvas.addEventListener('webglcontextlost', () => {
            listeners.abort(new Error('The browser took the WebGL context away'));
            if (isReady) {
                dispose();
                onLost?.();
            }
        }, { signal });

        const [headMesh, bodyMesh, textures] = await Promise.all([
            loadMesh(new URL('./meshes/head.bin', import.meta.url)),
            loadMesh(new URL('./meshes/body.bin', import.meta.url)),
            bakeTextures(renderer, 1, signal).then(keep),
        ]);
        signal.throwIfAborted();
        const atmosphere = makeAtmosphere(), scene = new Scene(), camera = new PerspectiveCamera(),
            post = keep(makePost(renderer));
        const sky = keep(makeSky(atmosphere, textures)), ground = keep(makeGround(atmosphere, textures));
        const beast = keep(makeBeast(atmosphere, textures, headMesh, bodyMesh));
        await pause();
        const decorations = keep(decorate(beast.heads, beast.group, atmosphere, textures));
        await pause();
        const snow = keep(makeSnow(atmosphere)), ash = keep(makeAsh(atmosphere)),
            mist = keep(makeMist(atmosphere, textures));
        const fires = [keep(makeFire(atmosphere, textures)), keep(makeFire(atmosphere, textures))],
            particles = [snow, ash, mist, ...fires];
        const key = new DirectionalLight(), rim = new DirectionalLight(), side = new DirectionalLight();
        const dome = new HemisphereLight(), fireLights = [new PointLight(), new PointLight()];
        keep(key.shadow);
        key.castShadow = true;
        key.shadow.bias = -0.0012;
        key.shadow.normalBias = 0.035;
        key.shadow.radius = 3;
        for (const light of fireLights) {
            light.intensity = 0;
            light.color.set('#ff7a22');
            light.distance = 9;
        }
        scene.add(sky.mesh, ...ground.objects, beast.group, key, key.target, rim, side, dome, ...fireLights,
            ...particles.map(({ mesh }) => mesh));

        let state = { ...initialState }, framing = initialFraming, progress = 0, smoothProgress = 0,
            time = fixedTime ?? 0;
        let pointer: { x: number; y: number } | undefined, isOnScreen = false, isSettled = false,
            hasSize = false, last = 0, lastTick = 0;
        let quality: Quality = qualities[startQuality], meanStep = 1 / 60, framesSinceChange = 0;
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        const reflections = keep(makeReflections(renderer));
        applyMood();
        await pause();
        const isStill = () => fixedTime !== undefined || reducedMotion.matches;

        applyQuality();
        await compileAll();
        signal.throwIfAborted();
        container.append(canvas);
        isReady = true;
        const resizing = new ResizeObserver(resize);
        keep({ dispose: () => resizing.disconnect() });
        const seeing = new IntersectionObserver(([entry]) => {
            isOnScreen = entry.isIntersecting;
            requestFrame();
        });
        keep({ dispose: () => seeing.disconnect() });
        resizing.observe(container);
        seeing.observe(container);
        window.addEventListener('pointermove', movePointer, { signal, passive: true });
        document.addEventListener('visibilitychange', requestFrame, { signal });
        reducedMotion.addEventListener('change', () => {
            applyMood();
            invalidate();
        }, { signal });
        window.addEventListener('resize', resize, { signal });
        renderFrame(0, Infinity);
        requestFrame();
        const hydraScene: HydraScene = {
            update(change) {
                if (!isDisposed) {
                    state = { ...state, ...change };
                    applyMood();
                    invalidate();
                }
            },
            setFraming(next) {
                framing = next;
                invalidate();
            },
            setProgress(next) {
                progress = Math.min(1, Math.max(0, next));
                invalidate();
            },
            dispose,
        };
        return hydraScene;

        async function loadMesh(url: URL) {
            const mesh = await readMesh(url, signal);
            for (const level of mesh.levels)
                keep(level);
            return mesh;
        }

        /** Lets the page respond between the steps of starting. */
        async function pause() {
            await new Promise(resolve => setTimeout(resolve));
            signal.throwIfAborted();
        }

        /** Compiles every shader without blocking, for the render targets that they will draw to.
         */
        async function compileAll() {
            const shadows = new Scene(),
                plainDepth = keep(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }));
            scene.traverse(object => {
                if (object instanceof Mesh && object.castShadow) {
                    const { geometry, material, customDepthMaterial } = object,
                        depth = customDepthMaterial ?? plainDepth;
                    // Shadows are of the back faces, and the program depends on that
                    depth.side = material.side === DoubleSide ? DoubleSide : BackSide;
                    shadows.add(object instanceof InstancedMesh ? keep(new InstancedMesh(geometry, depth, 1))
                        : new Mesh(geometry, depth));
                }
            });
            frameCamera(camera, framing, 0, canvas.width / canvas.height);
            const compiling: Promise<unknown>[] = [];
            const others = scene.children.filter(object => object !== beast.group);
            for (const object of [...others, ...beast.group.children, ...shadows.children]) {
                renderer.setRenderTarget(post.picture);
                const work = compileShaders(renderer, object, camera, scene, signal);
                // An error can arrive during the pause, before Promise.all observes these
                // promises.
                void work.catch(error => listeners.abort(error));
                compiling.push(work);
                renderer.setRenderTarget(null);
                await pause();
            }
            await Promise.all([...compiling, post.compile(signal)]);
        }

        function invalidate() {
            isSettled = false;
            requestFrame();
        }

        function requestFrame() {
            cancelAnimationFrame(frame);
            if (isReady && !isDisposed && hasSize && isOnScreen && !document.hidden && !(isStill() && isSettled))
                frame = requestAnimationFrame(now => {
                    const tickStep = (now - lastTick) / 1000;
                    lastTick = now;
                    // Fast screens get every other frame
                    if (now - last < 12) {
                        requestFrame();
                        return;
                    }
                    const step = Math.min(0.25, (now - last) / 1000);
                    last = now;
                    const render = () => renderFrame(step, isStill() ? Infinity : Math.min(step, 0.05));
                    measure ? measure(render) : render();
                    watchSpeed(tickStep);
                    requestFrame();
                });
        }

        function renderFrame(step: number, simulated: number) {
            time = fixedTime ?? (reducedMotion.matches ? 0 : time + Math.min(step, 0.05));
            smoothProgress += (progress - smoothProgress) * (1 - Math.exp(-7 * simulated));
            if (isStill())
                smoothProgress = progress;
            const late = Math.max(0, smoothProgress - 0.08) / 0.92, eased = late * late * (3 - 2 * late);
            const framed = frameCamera(camera, framing, eased, canvas.width / canvas.height);
            const input: BeastInput = { state, progress: smoothProgress, camera, framed, pointer,
                coarseness: quality.coarseness };
            atmosphere.uTime.value = time;
            beast.move(time, simulated, input);
            decorations.move(time, state.season === 'christmas', state.isDark ? 1 : 0.75);
            breatheFire(eased);
            adjustCamera?.(camera, input, beast);
            aimLights(eased);
            const { first, second } = framing, mix = (a: number, b: number) => a + (b - a) * eased;
            post.uniforms.uTime.value = isStill() ? 0 : time;
            post.uniforms.uFocus.value.set(mix(first.x, second.x),
                1 - mix(first.y + first.height, second.y + second.height),
                mix(first.x + first.width, second.x + second.width), 1 - mix(first.y, second.y));
            post.uniforms.uFade.value.set(state.isDark ? 0.86 : 0.92, eased);
            post.render(scene, camera);
            isSettled = true;
        }

        function breatheFire(eased: number) {
            const burning = beast.heads.filter(head => head.fire > 0.01);
            for (const [i, { mesh, uniforms }] of fires.entries()) {
                const head = burning[i], light = fireLights[i];
                mesh.visible = head !== undefined && !reducedMotion.matches;
                light.intensity = 0;
                if (head) {
                    uniforms.uMouth.value.copy(head.mouth);
                    uniforms.uForward.value.copy(head.forward);
                    uniforms.uFire.value = head.fire;
                    uniforms.uReach.value = 3.4 - 0.6 * eased;
                    const flicker = 0.75 + 0.15 * Math.sin(time * 23 + i) + 0.10 * Math.sin(time * 37.7 + i * 5);
                    light.position.copy(head.mouth).addScaledVector(head.forward, 1.0);
                    light.intensity = head.fire * flicker * (state.isDark ? 40 : 22);
                }
            }
        }

        /** Lights what the camera sees; the shadow map covers no more than that. */
        function aimLights(eased: number) {
            const middle = key.target.position.set(0, 7.0 - 4.0 * eased, 0.8 + 1.6 * eased), size = 5.0 - 0.7 * eased;
            key.position.copy(middle).add(keyFrom);
            Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 26 });
            key.shadow.camera.updateProjectionMatrix();
            atmosphere.uFogShape.value.w = 11 - 5.5 * eased;
            rim.position.set(5, 7, -7);
            side.position.set(7, 1.5, 6);
        }

        /** Sets the colors of the light, the fog and the reflections for the time of day. */
        function applyMood() {
            const { isDark, season } = state, look = isDark ? night : day;
            atmosphere.uFogColor.value.set(look.fog);
            atmosphere.uFogGlow.value.set(look.glow).multiplyScalar(look.glowStrength);
            atmosphere.uFogShape.value.set(look.density, 0.42, look.density * 1.7, 5.5);
            atmosphere.uGlowDirection.value.copy(moonDirection);
            snow.mesh.visible = season === 'christmas' && !reducedMotion.matches;
            ash.mesh.visible = season === 'regular' && !reducedMotion.matches;
            snow.uniforms.uColor.value.set(isDark ? '#8fa6bd' : '#e8edf0');
            ash.uniforms.uColor.value.set(isDark ? '#7d8a92' : '#c9ced0');
            ash.uniforms.uEmbers.value = isDark ? 1 : 0.5;
            mist.uniforms.uMist.value = season === 'regular' ? 1 : 0.55;
            atmosphere.uSnow.value = season === 'christmas' ? 1 : 0;
            atmosphere.uWet.value = season === 'christmas' ? 0.7 : 1;
            sky.uniforms.uZenith.value.set(look.zenith);
            sky.uniforms.uMoon.value = isDark ? 1 : 0;
            sky.uniforms.uMoonDirection.value.copy(moonDirection);
            for (const [light, [color, intensity]] of [[key, look.key], [rim, look.rim], [side, look.side]] as const) {
                light.color.set(color);
                light.intensity = intensity;
            }
            dome.color.set(look.zenith).lerp(new Color(look.fog), 0.5);
            dome.groundColor.set(look.ground);
            dome.intensity = look.dome;
            post.uniforms.uExposure.value = look.exposure;
            post.uniforms.uGlare.value = isDark ? 0.26 : 0.08;
            post.uniforms.uIsLight.value = isDark ? 0 : 1;
            scene.environment = reflections.get(look);
            scene.environmentIntensity = look.reflections;
        }

        /** Lowers the quality when the frames keep coming late. It never rises again, so that it
         *  can't flicker. */
        function watchSpeed(step: number) {
            // A long pause is not slowness
            if (step < 0.2 && !isStill()) {
                meanStep += (step - meanStep) * 0.04;
                framesSinceChange++;
                const next = qualities[qualities.indexOf(quality) + 1];
                if (next && framesSinceChange > 70 && meanStep > 0.0205) {
                    quality = next;
                    framesSinceChange = 0;
                    meanStep = 1 / 60;
                    applyQuality();
                }
            }
        }

        function applyQuality() {
            key.shadow.mapSize.setScalar(quality.shadowSize);
            key.shadow.map?.dispose();
            key.shadow.map = null;
            for (const some of particles)
                some.setShare(quality.particles);
            resize();
        }

        function movePointer(event: PointerEvent) {
            const box = canvas.getBoundingClientRect();
            if (box.width > 0 && box.height > 0)
                pointer = {
                    x: (event.clientX - box.left) / box.width * 2 - 1,
                    y: 1 - (event.clientY - box.top) / box.height * 2,
                };
        }

        function resize() {
            if (!isDisposed) {
                const width = container.clientWidth, height = container.clientHeight;
                hasSize = width > 0 && height > 0;
                const ratio = Math.min(devicePixelRatio, quality.maxRatio) * quality.scale;
                renderer.setPixelRatio(ratio);
                renderer.setSize(Math.max(width, Math.ceil(1 / ratio)), Math.max(height, Math.ceil(1 / ratio)), false);
                post.setSize(canvas.width, canvas.height, quality.samples);
                invalidate();
            }
        }
    } catch (error) {
        dispose();
        throw error;
    }

    function keep<T extends { dispose(): void }>(item: T): T {
        if (isDisposed)
            item.dispose();
        else
            disposables.push(item);
        return item;
    }

    function dispose() {
        if (!isDisposed) {
            isDisposed = true;
            cancelAnimationFrame(frame);
            listeners.abort();
            for (const item of disposables.splice(0).reverse())
                item.dispose();
            canvas.remove();
        }
    }
}

interface Quality {
    maxRatio: number;
    scale: number;
    /** Antialiasing samples per pixel. */
    samples: number;
    shadowSize: number;
    particles: number;
    coarseness: number;
}
const qualities: Quality[] = [
    { maxRatio: 1.5, scale: 1, samples: 4, shadowSize: 2048, particles: 1, coarseness: 0 },
    { maxRatio: 1, scale: 1, samples: 4, shadowSize: 1536, particles: 0.7, coarseness: 0 },
    { maxRatio: 1, scale: 0.85, samples: 2, shadowSize: 1024, particles: 0.5, coarseness: 1 },
    { maxRatio: 1, scale: 0.65, samples: 2, shadowSize: 768, particles: 0.35, coarseness: 1 },
    { maxRatio: 1, scale: 0.5, samples: 0, shadowSize: 512, particles: 0.2, coarseness: 2 },
];

const keyFrom = new Vector3(-6.5, 8.5, 7.5), moonDirection = new Vector3(-0.10, 0.50, -1).normalize();

const night = {
    fog: '#101a20', glow: '#6f8ea6', glowStrength: 0.12, zenith: '#04070b', ground: '#0a0806', density: 0.028,
        exposure: 1.25,
    key: ['#a9c3de', 3.1], rim: ['#bcd6f2', 5.0], side: ['#ff9a55', 1.1], dome: 0.8, reflections: 0.75,
} as const;
const day = {
    fog: '#a0a8ab', glow: '#e3e6e2', glowStrength: 0.16, zenith: '#78868e', ground: '#2c2721', density: 0.026,
        exposure: 0.95,
    key: ['#f4efe6', 3.0], rim: ['#dfe9f2', 3.2], side: ['#c9b59a', 0.5], dome: 1.0, reflections: 0.75,
} as const;

type Look = typeof night | typeof day;

/** What wet things reflect: a sky with a bright break in the clouds, and a warm glow low on a
 *  side. */
function makeReflections(renderer: WebGLRenderer) {
    const generator = new PMREMGenerator(renderer), made = new Map<Look, WebGLRenderTarget>();
    return {
        get(look: Look): Texture {
            const target = made.get(look) ?? drawReflections(generator, look);
            made.set(look, target);
            return target.texture;
        },
        dispose() {
            generator.dispose();
            for (const target of made.values())
                target.dispose();
        },
    };
}

function drawReflections(generator: PMREMGenerator, look: Look): WebGLRenderTarget {
    const room = new Scene(), sphere = new SphereGeometry(1, 16, 12);
    const add = (color: string, strength: number, at: [number, number, number], size: number) => {
        const mesh = new Mesh(sphere, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength),
            side: BackSide }));
        mesh.position.set(...at);
        mesh.scale.setScalar(size);
        room.add(mesh);
    };
    add(look.fog, 1, [0, 0, 0], 20);
    add(look.ground, 1, [0, -21, 0], 18);
    add(look.rim[0], look.rim[1] * 0.9, [5, 8, -7], 2.2);
    add(look.key[0], look.key[1] * 0.9, [-7, 8, 5], 2.0);
    add(look.side[0], look.side[1] * 1.6, [9, 0.5, 5], 1.6);
    try {
        return generator.fromScene(room, 0.03);
    } finally {
        sphere.dispose();
        for (const mesh of room.children)
            ((mesh as Mesh).material as MeshBasicMaterial).dispose();
    }
}
