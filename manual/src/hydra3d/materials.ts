import {
    Color, type IUniform, MeshDepthMaterial, MeshStandardMaterial, type MeshStandardMaterialParameters,
    RGBADepthPacking,
    Vector3, Vector4, type WebGLProgramParametersWithUniforms,
} from 'three';

import { fogGlsl } from './glsl';

export type Uniforms = Record<string, IUniform>;

/** Uniforms that every material of the scene shares. */
export interface Atmosphere extends Uniforms {
    uTime: IUniform<number>;
    uFogColor: IUniform<Color>;
    uFogGlow: IUniform<Color>;
    uFogShape: IUniform<Vector4>;
    uGlowDirection: IUniform<Vector3>;
    /** How much snow lies on things. */
    uSnow: IUniform<number>;
    /** How wet things are. */
    uWet: IUniform<number>;
}

export const makeAtmosphere = (): Atmosphere => ({
    uTime: { value: 0 },
    uFogColor: { value: new Color() },
    uFogGlow: { value: new Color() },
    uFogShape: { value: new Vector4(0.03, 0.5, 0.05, 4) },
    uGlowDirection: { value: new Vector3(0, 0, -1) },
    uSnow: { value: 0 },
    uWet: { value: 0.5 },
});

/** Code to put into a standard material's shaders, by the place it goes to. */
export interface ShaderParts {
    /** A name that is different for each different code. */
    name: string;
    defines?: Record<string, string | number>;
    uniforms: Uniforms;
    vertexHead?: string;
    /** Changes `transformed` and `objectNormal`. */
    vertex?: string;
    fragmentHead?: string;
    /** Sets `diffuseColor`. */
    color?: string;
    /** Sets `roughnessFactor`. */
    roughness?: string;
    /** Changes `normal`, which is in view space. */
    normal?: string;
    /** Changes `totalEmissiveRadiance`. */
    emissive?: string;
    /** Adds to `reflectedLight`. */
    light?: string;
    /** Sets `ao`, which dims all light. */
    occlusion?: string;
}

export function makeMaterial(atmosphere: Atmosphere, parts: ShaderParts,
    parameters: MeshStandardMaterialParameters = {}): MeshStandardMaterial {
    const material = new MeshStandardMaterial(parameters);
    material.defines = { ...material.defines, ...parts.defines };
    material.onBeforeCompile = shader => {
        patchVertex(shader, atmosphere, parts, 'beginnormal_vertex');
        shader.fragmentShader = insertAll(shader.fragmentShader, {
            common: `varying vec3 vWorld; uniform float uTime, uSnow, uWet; ${fogGlsl} ${parts.fragmentHead ?? ''}`,
            color_fragment: parts.color,
            roughnessmap_fragment: parts.roughness,
            normal_fragment_maps: parts.normal,
            emissivemap_fragment: parts.emissive,
            lights_fragment_end: parts.light,
            aomap_fragment: parts.occlusion && `float ao = 1.0; ${parts.occlusion}
                reflectedLight.indirectDiffuse *= ao;
                reflectedLight.indirectSpecular *= ao * ao;
                reflectedLight.directDiffuse *= mix(ao, 1.0, 0.35);
                reflectedLight.directSpecular *= ao;`,
            fog_fragment: 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWorld);',
        });
    };
    material.customProgramCacheKey = () => parts.name;
    return material;
}

/** The same shape for the shadow map. */
export function makeDepthMaterial(atmosphere: Atmosphere, parts: ShaderParts): MeshDepthMaterial {
    const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    material.defines = { ...parts.defines };
    material.onBeforeCompile = shader => patchVertex(shader, atmosphere, parts, 'begin_vertex');
    material.customProgramCacheKey = () => `${parts.name} depth`;
    return material;
}

/** Puts `parts.vertex` in the place of `chunk`, the first one that needs the normal or the
 *  position. */
function patchVertex(shader: WebGLProgramParametersWithUniforms, atmosphere: Atmosphere, parts: ShaderParts,
    chunk: 'beginnormal_vertex' | 'begin_vertex') {
    Object.assign(shader.uniforms, atmosphere, parts.uniforms);
    shader.vertexShader = insertAll(shader.vertexShader, {
        common: `varying vec3 vWorld; uniform float uTime; ${parts.vertexHead ?? ''}`,
        project_vertex: `vWorld = (modelMatrix *
            #ifdef USE_INSTANCING
                instanceMatrix *
            #endif
            vec4(transformed, 1.0)).xyz;`,
    });
    for (const [name, code] of [[chunk, `vec3 objectNormal = normal, transformed = position; ${parts.vertex ?? ''}`],
        ['begin_vertex', '']])
        shader.vertexShader = shader.vertexShader.replace(`#include <${name}>`, code);
}

/** Adds each code after the chunk of its name. */
function insertAll(source: string, codes: Record<string, string | undefined>): string {
    for (const [chunk, code] of Object.entries(codes))
        if (code)
            source = source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
    return source;
}
