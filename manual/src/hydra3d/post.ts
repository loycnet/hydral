import {
    AdditiveBlending, BufferAttribute, BufferGeometry, type Camera, HalfFloatType, type IUniform, LinearFilter, Mesh,
    OrthographicCamera, type Scene,
    ShaderMaterial, Vector2, Vector4, WebGLRenderTarget, type WebGLRenderer,
} from 'three';

import { compileShaders } from './compileShaders';

/** Renders a scene in linear light, then adds glare, film tone, vignette and grain, and fades it
 *  into the page. */
export interface Post {
    /** What the scene is drawn to. */
    picture: WebGLRenderTarget;
    render(scene: Scene, camera: Camera): void;
    setSize(width: number, height: number, samples: number): void;
    uniforms: {
        uExposure: IUniform<number>;
        uGlare: IUniform<number>;
        uTime: IUniform<number>;
        /** Where the picture is clear, in the viewport: left, bottom, right, top. It fades out
         *  away from it. */
        uFocus: IUniform<Vector4>;
        /** How much it fades out: at the far side, and at the bottom edge. */
        uFade: IUniform<Vector2>;
        uIsLight: IUniform<number>;
    };
    /** Compiles its shaders without blocking. */
    compile(signal?: AbortSignal): Promise<unknown>;
    dispose(): void;
}

const glareLevels = 4;

export function makePost(renderer: WebGLRenderer): Post {
    const picture = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
    const glares = Array.from({ length: glareLevels }, () => new WebGLRenderTarget(4, 4, {
        type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter,
    }));
    const triangle = new BufferGeometry().setAttribute('position',
        new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const camera = new OrthographicCamera();
    const down = makePass(downShader, { uSource: { value: null }, uTexel: { value: new Vector2() },
        uThreshold: { value: 0 } });
    const rise = makePass(riseShader, { uSource: { value: null }, uTexel: { value: new Vector2() } });
    rise.material.transparent = true;
    rise.material.blending = AdditiveBlending;
    const uniforms: Post['uniforms'] = {
        uExposure: { value: 1 }, uGlare: { value: 0.3 }, uTime: { value: 0 },
            uFocus: { value: new Vector4(0, 0, 1, 1) },
        uFade: { value: new Vector2() }, uIsLight: { value: 0 },
    };
    const develop = makePass(developShader, { ...uniforms, uSource: { value: picture.texture },
        uGlareSource: { value: glares[0].texture } });
    const passes = [down, rise, develop];
    return {
        picture, uniforms, render, setSize,
        compile(signal) {
            renderer.setRenderTarget(glares[0]);
            const compiling = [down, rise].map(pass => compileShaders(renderer, pass, camera, undefined, signal));
            renderer.setRenderTarget(null);
            return Promise.all([...compiling, compileShaders(renderer, develop, camera, undefined, signal)]);
        },
        dispose() {
            for (const item of [picture, ...glares, triangle, ...passes.map(pass => pass.material)])
                item.dispose();
        },
    };

    function makePass(fragmentShader: string, passUniforms: Record<string, IUniform>) {
        const pass = new Mesh(triangle, new ShaderMaterial({
            uniforms: passUniforms, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
            vertexShader: `varying vec2 vUv; void main() {
                vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        }));
        pass.frustumCulled = false;
        return pass;
    }

    function setSize(width: number, height: number, samples: number) {
        if (picture.samples !== samples) {
            picture.samples = samples;
            picture.dispose();
        }
        picture.setSize(width, height);
        glares.forEach((glare, i) => glare.setSize(Math.max(1, width >> i + 2), Math.max(1, height >> i + 2)));
    }

    function render(scene: Scene, sceneCamera: Camera) {
        renderer.setRenderTarget(picture);
        renderer.render(scene, sceneCamera);
        let source = picture;
        for (const [i, glare] of glares.entries()) {
            down.material.uniforms.uThreshold.value = i ? 0 : 0.9;
            draw(down, source, glare);
            source = glare;
        }
        renderer.autoClear = false;
        for (let i = glareLevels - 1; i > 0; i--)
            draw(rise, glares[i], glares[i - 1]);
        renderer.autoClear = true;
        renderer.setRenderTarget(null);
        renderer.render(develop, camera);
    }

    function draw(pass: typeof down, source: WebGLRenderTarget, target: WebGLRenderTarget) {
        pass.material.uniforms.uSource.value = source.texture;
        pass.material.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
        renderer.setRenderTarget(target);
        renderer.render(pass, camera);
    }
}

const downShader = /* glsl */`
varying vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uThreshold;
void main() {
    vec3 sum = vec3(0.0);
    for (int y = 0; y < 2; y++)
        for (int x = 0; x < 2; x++) {
            vec3 c = min(texture2D(uSource, vUv + (vec2(x, y) * 2.0 - 1.0) * uTexel).rgb, vec3(12.0));
            float peak = max(c.r, max(c.g, c.b));
            sum += c * (uThreshold > 0.0 ? smoothstep(uThreshold, uThreshold * 2.2, peak) : 1.0);
        }
    gl_FragColor = vec4(sum * 0.25, 1.0);
}`;

const riseShader = /* glsl */`
varying vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
void main() {
    vec3 sum = texture2D(uSource, vUv).rgb * 2.0;
    for (int i = 0; i < 6; i++) {
        float a = float(i) * 1.0472;
        sum += texture2D(uSource, vUv + vec2(cos(a), sin(a)) * uTexel * 1.3).rgb;
    }
    gl_FragColor = vec4(sum / 8.0 * 0.85, 1.0);
}`;

const developShader = /* glsl */`
varying vec2 vUv;
uniform sampler2D uSource, uGlareSource;
uniform float uExposure, uGlare, uTime, uIsLight;
uniform vec4 uFocus;
uniform vec2 uFade;
// Stephen Hill's fit of the ACES film curve
vec3 toFilm(vec3 c) {
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0,
        1.0);
}
void main() {
    vec3 color = texture2D(uSource, vUv).rgb + texture2D(uGlareSource, vUv).rgb * uGlare;
    color = toFilm(color * uExposure);
    color = mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
    // Muted colors, with cool shadows
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(gray), color, 0.90);
    color = mix(color, color * vec3(0.95, 1.0, 1.05) + vec3(0.0, 0.003, 0.007), 1.0 - smoothstep(0.0, 0.5, gray));
    vec2 middle = (uFocus.xy + uFocus.zw) * 0.5, away = max(max(uFocus.xy - vUv, vUv - uFocus.zw), 0.0);
    color *= mix(1.0 - 0.45 * smoothstep(0.35, 1.0, length((vUv - middle) / max(uFocus.zw - uFocus.xy, 0.3)) * 0.9),
        1.0, uIsLight * 0.7);
    float grain = fract(sin(dot(gl_FragCoord.xy + mod(uTime * 60.0, 64.0) * 7.0, vec2(12.9898, 78.233)))
        * 43758.5453) - 0.5;
    color += grain * 0.022;
    float alpha = 1.0 - uFade.x * smoothstep(0.0, 0.26, length(away));
    alpha *= 1.0 - uFade.y * smoothstep(0.12, 0.0, vUv.y);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0) * alpha, alpha);
}`;
